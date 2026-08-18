import React, { useRef, useState, useEffect } from "react";
import Webcam from "react-webcam";
import {
  createPoseDetector,
  loadPoseClassifier,
  classifyPose,
  disposePoseModels,
} from "@/lib/poseDetection";
import { count } from "../utils/music";
import "./Yoga.css";
import DropDown from "../components/DropDown/DropDown";
import { poseImages } from "../utils/pose_images";
import { poseInstructions, tutorials } from "../utils/data";
import { POINTS, keypointConnections } from "../utils/data";
import { drawPoint, drawSegment } from "../utils/helper";
import { Button } from "@/components/ui/button";
import { Volume2, VolumeOff, Camera, Sparkles, Target } from "lucide-react";

// Change skeleton color to be visible on white background
let skeletonColor = "rgb(30,30,30)";
let poseList = [
  "Tree",
  "Chair",
  "Cobra",
  "Warrior",
  "Dog",
  "Shoulderstand",
  "Traingle",
];

let interval;
let trainingInterval;
let samplingInterval;
let confidenceValues = [];
let currentConfidenceValue = 0;
let isCurrentlyTraining = false;
let flag = false;
let nextPoseTimeout = null;

function Yoga() {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const detectorRef = useRef(null);
  const classifierRef = useRef(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [startingTime, setStartingTime] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [poseTime, setPoseTime] = useState(0);
  const [bestPerform, setBestPerform] = useState(0);
  const [currentPose, setCurrentPose] = useState("Tree");
  const [modelsReady, setModelsReady] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const [score, setScore] = useState(0);
  const [isTraining, setIsTraining] = useState(false);
  const [samples, setSamples] = useState(0);
  const [currentConfidence, setCurrentConfidence] = useState(0);
  const [predictedIQ, setPredictedIQ] = useState(null);

  const currentPoseRef = useRef(currentPose);
  const countdownRef = useRef(countdown);

  // New state variables for transitions
  const [autoProgress, setAutoProgress] = useState(true);
  const [showPoseTransition, setShowPoseTransition] = useState(false);
  const [nextPoseName, setNextPoseName] = useState("");
  const [transitionCountdown, setTransitionCountdown] = useState(3);
  const [showSequenceProgress, setShowSequenceProgress] = useState(false);
  const [completedPoses, setCompletedPoses] = useState([]);
  const [isAutoProgressPending, setIsAutoProgressPending] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speakInstructions = () => {
    const steps = poseInstructions[currentPose]?.filter(
      (step) => !step.startsWith("Source")
    );
    if (!steps?.length) return;

    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(steps.join(". "));
    speech.lang = "en-US";
    speech.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(speech);
    setIsSpeaking(true);
  };

  const stopSpeech = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  useEffect(() => {
    currentPoseRef.current = currentPose;
  }, [currentPose]);

  useEffect(() => {
    countdownRef.current = countdown;
  }, [countdown]);

  useEffect(() => {
    runMovenet();
    return () => window.speechSynthesis.cancel();
  }, []);

  useEffect(() => {
    const timeDiff = (currentTime - startingTime) / 1000;
    if (flag) {
      setPoseTime(timeDiff);
    }
    if ((currentTime - startingTime) / 1000 > bestPerform) {
      setBestPerform(timeDiff);
    }
  }, [currentTime]);

  useEffect(() => {
    setCurrentTime(0);
    setPoseTime(0);
    setBestPerform(0);
  }, [currentPose]);

  useEffect(() => {
    return () => {
      cleanupAllIntervals();
      if (nextPoseTimeout) {
        clearTimeout(nextPoseTimeout);
        nextPoseTimeout = null;
      }
      disposePoseModels(detectorRef.current, classifierRef.current);
    };
  }, []);

  // Transition countdown effect
  useEffect(() => {
    let transitionTimer;
    if (showPoseTransition && transitionCountdown > 0) {
      transitionTimer = setTimeout(() => {
        setTransitionCountdown((prev) => prev - 1);
      }, 1000);
    } else if (showPoseTransition && transitionCountdown === 0) {
      // When transition countdown reaches 0, update pose and reset
      setCurrentPose(nextPoseName);
      setShowPoseTransition(false);
      setTransitionCountdown(3);

      // Reset training-related states
      setScore(0);
      setSamples(0);
      setPredictedIQ(null);

      // Start the next training after a small delay
      setTimeout(() => {
        startTraining();
      }, 500);
    }

    return () => {
      if (transitionTimer) clearTimeout(transitionTimer);
    };
  }, [showPoseTransition, transitionCountdown, nextPoseName]);

  function cleanupAllIntervals() {
    if (interval) clearInterval(interval);
    if (trainingInterval) clearInterval(trainingInterval);
    if (samplingInterval) clearInterval(samplingInterval);
  }

  const runMovenet = async () => {
    try {
      const detector = await createPoseDetector();
      const poseClassifier = await loadPoseClassifier();

      detectorRef.current = detector;
      classifierRef.current = poseClassifier;

      const countAudio = new Audio(count);
      countAudio.loop = true;

      if (interval) clearInterval(interval);

      interval = setInterval(() => {
        detectPose(detector, poseClassifier, countAudio);
      }, 100);

      setShowSequenceProgress(true);
      setCompletedPoses([]);
      setModelsReady(true);
    } catch (error) {
      console.error("Error initializing models:", error);
    }
  };

  const detectPose = async (detector, poseClassifier, countAudio) => {
    if (
      typeof webcamRef.current !== "undefined" &&
      webcamRef.current !== null &&
      webcamRef.current.video.readyState === 4
    ) {
      try {
        let notDetected = 0;
        const video = webcamRef.current.video;
        const pose = await detector.estimatePoses(video);
        const ctx = canvasRef.current.getContext("2d");

        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

        ctx.save();
        ctx.scale(-1, 1);
        ctx.translate(-canvasRef.current.width, 0);

        const keypoints = pose[0].keypoints;

        let input = keypoints.map((keypoint) => {
          if (keypoint.score > 0.4) {
            if (
              !(keypoint.name === "left_eye" || keypoint.name === "right_eye")
            ) {
              drawPoint(ctx, keypoint.x, keypoint.y, 8, "rgb(30,30,30)");
              let connections = keypointConnections[keypoint.name];
              try {
                connections.forEach((connection) => {
                  let conName = connection.toUpperCase();
                  drawSegment(
                    ctx,
                    [keypoint.x, keypoint.y],
                    [
                      keypoints[POINTS[conName]].x,
                      keypoints[POINTS[conName]].y,
                    ],
                    skeletonColor
                  );
                });
              } catch (err) {}
            }
          } else {
            notDetected += 1;
          }
          return [keypoint.x, keypoint.y];
        });

        if (notDetected > 4) {
          skeletonColor = "rgb(30,30,30)";
          ctx.restore();
          return;
        }

        const confidence = await classifyPose(
          poseClassifier,
          input,
          currentPoseRef.current
        );

        currentConfidenceValue = confidence;
        setCurrentConfidence(Math.round(confidence));

        if (confidence > 97) {
          if (!flag) {
            countAudio.play();
            setStartingTime(new Date(Date()).getTime());
            flag = true;
          }
          setCurrentTime(new Date(Date()).getTime());
          skeletonColor = "rgb(0,255,0)";
        } else {
          flag = false;
          skeletonColor = "rgb(30,30,30)";
          countAudio.pause();
          countAudio.currentTime = 0;
        }

        ctx.font = "bold 24px Arial";
        ctx.fillStyle = "rgb(30,30,30)";
        const canvasWidth = canvasRef.current.width;
        ctx.fillText(`Pose: ${currentPoseRef.current}`, canvasWidth - 200, 50);
        ctx.fillText(`Confidence: ${Math.round(confidence)}%`, 50, 50);

        if (isCurrentlyTraining) {
          ctx.fillText(`Training: ${countdownRef.current}s`, canvasWidth - 200, 90);
          ctx.fillText(`Samples: ${confidenceValues.length}`, 50, 90);
        }

        ctx.restore();
      } catch (err) {
        console.log("Error in pose detection:", err);
      }
    }
  };

  const startSamplingConfidence = () => {
    confidenceValues = [];

    samplingInterval = setInterval(() => {
      if (isCurrentlyTraining && currentConfidenceValue > 0) {
        confidenceValues.push(currentConfidenceValue);
        setSamples(confidenceValues.length);
        console.log(
          "Added confidence:",
          currentConfidenceValue,
          "Total samples:",
          confidenceValues.length
        );
      }
    }, 100);
  };

  const predictIQ = (score) => {
    if (score >= 9) {
      return "140-160 (Genius)";
    } else if (score >= 8) {
      return "120-140 (Highly Intelligent)";
    } else if (score >= 7) {
      return "110-120 (Above Average)";
    } else if (score >= 6) {
      return "90-110 (Average)";
    } else if (score >= 5) {
      return "80-90 (Below Average)";
    } else {
      return "70-80 (Low)";
    }
  };

  const calculateScore = () => {
    console.log("Calculating final score...");
    console.log("Confidence values collected:", confidenceValues.length);

    if (confidenceValues.length === 0) {
      console.log("No confidence values recorded");
      setScore(0);
      setPredictedIQ("N/A");
      return;
    }

    const totalConfidence = confidenceValues.reduce(
      (sum, score) => sum + score,
      0
    );
    const averageConfidence = totalConfidence / confidenceValues.length;

    const finalScore = (averageConfidence / 100) * 10;
    setScore(finalScore.toFixed(2));
    setSamples(confidenceValues.length);

    const iqRange = predictIQ(finalScore);
    setPredictedIQ(iqRange);

    setShowConfetti(true);
    setTimeout(() => setShowConfetti(false), 5000);

    // Add current pose to completed poses
    if (!completedPoses.includes(currentPose)) {
      setCompletedPoses((prev) => [...prev, currentPose]);
    }

    // Only auto-progress if it's enabled
    if (autoProgress) {
      // Clear any existing timeouts
      if (nextPoseTimeout) {
        clearTimeout(nextPoseTimeout);
      }

      // Set auto-progress pending flag to show the indicator
      setIsAutoProgressPending(true);

      // Schedule next pose change after exactly 3 seconds
      nextPoseTimeout = setTimeout(() => {
        moveToNextPose();
        setIsAutoProgressPending(false);
        nextPoseTimeout = null;
      }, 3000);

      console.log("Auto-progress scheduled in 3 seconds");
    }
  };

  const moveToNextPose = () => {
    // Cancel any pending auto-progress
    if (nextPoseTimeout) {
      clearTimeout(nextPoseTimeout);
      nextPoseTimeout = null;
    }

    setIsAutoProgressPending(false);

    // Find the current pose index
    const currentIndex = poseList.indexOf(currentPose);

    // Determine the next pose (loop back to beginning if at the end)
    const nextIndex = (currentIndex + 1) % poseList.length;
    const nextPose = poseList[nextIndex];

    // Show transition UI
    setNextPoseName(nextPose);
    setShowPoseTransition(true);
    setTransitionCountdown(3);
  };

  useEffect(() => {
    if (countdown == 0 && autoProgress) {
      moveToNextPose();
    }
  }, [countdown]);

  const startTraining = () => {
    console.log("Training started");

    setIsTraining(true);
    isCurrentlyTraining = true;

    setCountdown(10);
    setScore(0);
    setSamples(0);
    confidenceValues = [];

    startSamplingConfidence();

    if (trainingInterval) clearInterval(trainingInterval);

    trainingInterval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(trainingInterval);
          clearInterval(samplingInterval);
          setIsTraining(false);
          isCurrentlyTraining = false;

          calculateScore();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const resetSession = () => {
    if (nextPoseTimeout) {
      clearTimeout(nextPoseTimeout);
      nextPoseTimeout = null;
    }
    setIsAutoProgressPending(false);
    isCurrentlyTraining = false;
    setIsTraining(false);
    setCompletedPoses([]);
    setScore(0);
    setSamples(0);
    setPredictedIQ(null);
    setCountdown(10);
    setCurrentPose("Tree");
  };

  const instructionSteps =
    poseInstructions[currentPose]?.filter((step) => !step.startsWith("Source")) ??
    [];

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      <header className="shrink-0 flex items-center justify-between px-4 py-2 border-b border-gray-200 bg-white gap-4">
        <div className="min-w-0">
          <h1 className="text-base font-bold text-gray-900 truncate">
            Yoga Pose AI Trainer
          </h1>
          <p className="text-[11px] text-gray-500 truncate">
            {modelsReady
              ? "Select a pose, follow the steps, match the reference — skeleton turns green when correct"
              : "Loading AI models..."}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {showSequenceProgress && (
            <div className="hidden sm:flex items-center gap-1">
              {poseList.map((pose) => (
                <div
                  key={pose}
                  className={`w-2 h-2 rounded-full ${
                    pose === currentPose
                      ? "bg-blue-500"
                      : completedPoses.includes(pose)
                      ? "bg-green-500"
                      : "bg-gray-300"
                  }`}
                  title={pose}
                />
              ))}
            </div>
          )}
          <div className="text-right text-xs">
            <div className="font-semibold text-gray-900">{currentConfidence}%</div>
            <div className="text-gray-500">confidence</div>
          </div>
          <div className="text-right text-xs">
            <div className="font-semibold text-gray-900">{poseTime.toFixed(1)}s</div>
            <div className="text-gray-500">hold time</div>
          </div>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-12 gap-3 p-3 min-h-0">
        {/* Left: full pose list */}
        <div className="col-span-2 flex flex-col min-h-0">
          <h2 className="text-[10px] font-semibold text-gray-500 uppercase mb-1.5 shrink-0">
            All Poses
          </h2>
          <DropDown
            poseList={poseList}
            currentPose={currentPose}
            setCurrentPose={setCurrentPose}
            completedPoses={completedPoses}
          />
        </div>

        {/* Center: reference + instructions */}
        <div className="col-span-3 flex flex-col gap-2 min-h-0">
          <div className="shrink-0 bg-white rounded-lg border border-gray-200 p-2">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-[10px] font-semibold text-gray-500 uppercase">
                {currentPose} Reference
              </h2>
              <Button
                size="sm"
                variant="outline"
                className="h-6 text-[10px] px-2"
                onClick={isSpeaking ? stopSpeech : speakInstructions}
              >
                {isSpeaking ? (
                  <>
                    <VolumeOff className="w-3 h-3 mr-0.5" /> Stop
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3 h-3 mr-0.5" /> Listen
                  </>
                )}
              </Button>
            </div>
            <div className="h-28 flex items-center justify-center bg-gray-100 rounded-md">
              <img
                src={poseImages[currentPose]}
                alt={currentPose}
                className="max-h-full max-w-full object-contain p-1"
              />
            </div>
          </div>

          <div className="flex-1 flex flex-col min-h-0 bg-white rounded-lg border border-gray-200 p-2">
            <h2 className="text-[10px] font-semibold text-gray-500 uppercase mb-1 shrink-0">
              How to do {currentPose}
            </h2>
            <ol className="flex-1 overflow-y-auto space-y-1 min-h-0">
              {instructionSteps.map((step, index) => (
                <li key={index} className="flex gap-1.5 text-[11px] text-gray-700 leading-snug">
                  <span className="shrink-0 w-4 h-4 rounded-full bg-blue-100 text-blue-700 text-[10px] font-semibold flex items-center justify-center">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="shrink-0 space-y-1">
            {tutorials.slice(0, 2).map((tip, i) => (
              <div key={i} className="flex items-start gap-1.5 text-[10px] text-gray-500">
                <Sparkles className="w-3 h-3 shrink-0 text-amber-500 mt-0.5" />
                <span>{tip}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: live webcam */}
        <div className="col-span-7 flex flex-col min-h-0">
          <div className="relative flex-1 bg-gray-900 rounded-lg overflow-hidden border border-gray-200 min-h-0">
            <Webcam
              width="100%"
              height="100%"
              id="webcam"
              ref={webcamRef}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
              mirrored={true}
            />
            <canvas
              ref={canvasRef}
              id="my-canvas"
              width="640"
              height="480"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                zIndex: 1,
              }}
            />

            <div className="absolute top-2 left-2 bg-black/60 text-white text-xs font-medium px-2 py-1 rounded z-10">
              {currentPose}
            </div>
            <div className="absolute top-2 right-2 bg-black/60 text-white text-xs font-medium px-2 py-1 rounded z-10">
              {currentConfidence}%
            </div>

            {!modelsReady && (
              <div className="absolute inset-0 bg-gray-900/80 flex items-center justify-center z-10">
                <p className="text-white text-sm">Loading pose detection...</p>
              </div>
            )}

            {isTraining && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-xs font-medium px-3 py-1 rounded-full z-10">
                Training: {countdown}s
              </div>
            )}
            {!isTraining && isAutoProgressPending && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-green-600 text-white text-xs font-medium px-3 py-1 rounded-full z-10">
                Next pose in 3s...
              </div>
            )}

            {completedPoses.length === poseList.length && (
              <div className="absolute inset-0 bg-white/90 flex items-center justify-center z-20">
                <div className="text-center">
                  <h2 className="text-lg font-bold text-gray-900 mb-2">
                    All poses complete!
                  </h2>
                  <Button size="sm" onClick={resetSession}>
                    Start Over
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="shrink-0 px-4 py-2 border-t border-gray-200 bg-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs text-gray-600">
          <div className="flex items-center gap-1">
            <Camera className="w-3.5 h-3.5 text-blue-500" />
            <span>Allow camera access</span>
          </div>
          <div className="flex items-center gap-1">
            <Target className="w-3.5 h-3.5 text-green-500" />
            <span>Green skeleton = correct</span>
          </div>
          {isTraining ? (
            <span className="text-blue-600 font-medium">Samples: {samples}</span>
          ) : countdown === 0 && score > 0 ? (
            <span className="font-medium">
              Score: {score}/10 · {predictedIQ}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-gray-600 mr-2">
            <input
              type="checkbox"
              checked={autoProgress}
              onChange={() => {
                setAutoProgress(!autoProgress);
                if (autoProgress && nextPoseTimeout) {
                  clearTimeout(nextPoseTimeout);
                  nextPoseTimeout = null;
                  setIsAutoProgressPending(false);
                }
              }}
              className="accent-blue-500"
            />
            Auto-next
          </label>
          <Button
            size="sm"
            onClick={startTraining}
            disabled={isTraining || !modelsReady}
            className="bg-blue-600 hover:bg-blue-700 text-xs"
          >
            {isTraining ? "Training..." : "Start Training"}
          </Button>
          {!isTraining && countdown === 0 && (
            <Button
              size="sm"
              onClick={moveToNextPose}
              className="bg-green-600 hover:bg-green-700 text-xs"
            >
              {isAutoProgressPending ? "Skip Wait" : "Next Pose"}
            </Button>
          )}
        </div>
      </footer>

      {showPoseTransition && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-white/90">
          <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-lg text-center max-w-xs">
            <h2 className="text-base font-bold text-gray-900 mb-2">
              Next: {nextPoseName}
            </h2>
            <img
              src={poseImages[nextPoseName]}
              alt={nextPoseName}
              className="h-20 mx-auto object-contain mb-2"
            />
            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 font-bold text-lg flex items-center justify-center mx-auto">
              {transitionCountdown}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Yoga;