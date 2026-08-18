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
  const [isStartPose, setIsStartPose] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [score, setScore] = useState(0);
  const [isTraining, setIsTraining] = useState(false);
  const [samples, setSamples] = useState(0);
  const [currentConfidence, setCurrentConfidence] = useState(0);
  const [predictedIQ, setPredictedIQ] = useState(null);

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
          currentPose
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
        ctx.fillText(`Pose: ${currentPose}`, canvasWidth - 200, 50);
        ctx.fillText(`Confidence: ${Math.round(confidence)}%`, 50, 50);

        if (isCurrentlyTraining) {
          ctx.fillText(`Training: ${countdown}s`, canvasWidth - 200, 90);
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

  const stopPose = () => {
    // Clear any pending auto-progress timeouts
    if (nextPoseTimeout) {
      clearTimeout(nextPoseTimeout);
      nextPoseTimeout = null;
    }

    setIsAutoProgressPending(false);
    setIsStartPose(false);
    cleanupAllIntervals();
    isCurrentlyTraining = false;
    setShowSequenceProgress(false);
  };

  const startYoga = () => {
    setIsStartPose(true);
    runMovenet();
  };

  if (isStartPose) {
    return (
      <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
        <header className="shrink-0 flex items-center justify-between px-4 py-2 border-b border-gray-200 bg-white">
          <div>
            <h1 className="text-lg font-bold text-gray-900">
              Training: {currentPose}
            </h1>
            <p className="text-xs text-gray-500">
              Skeleton turns green when your pose is correct
            </p>
          </div>
          {showSequenceProgress && (
            <div className="flex items-center gap-1.5">
              {poseList.map((pose) => (
                <div
                  key={pose}
                  className={`w-2.5 h-2.5 rounded-full ${
                    pose === currentPose
                      ? "bg-blue-500"
                      : completedPoses.includes(pose)
                      ? "bg-green-500"
                      : "bg-gray-300"
                  }`}
                  title={pose}
                />
              ))}
              <span className="text-xs text-gray-500 ml-1">
                {poseList.indexOf(currentPose) + 1}/{poseList.length}
              </span>
            </div>
          )}
        </header>

        <div className="flex-1 grid grid-cols-12 gap-3 p-3 min-h-0">
          <div className="col-span-3 flex flex-col gap-2 min-h-0">
            <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm">
              <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">
                Performance
              </h3>
              <div className="text-sm text-gray-700 space-y-1">
                <div className="flex justify-between">
                  <span>Pose Time</span>
                  <span className="font-semibold">{poseTime.toFixed(1)}s</span>
                </div>
                <div className="flex justify-between">
                  <span>Best Time</span>
                  <span className="font-semibold">{bestPerform.toFixed(1)}s</span>
                </div>
                <div className="flex justify-between">
                  <span>Confidence</span>
                  <span className="font-semibold">{currentConfidence}%</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm flex-1 min-h-0 flex flex-col">
              <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">
                Reference
              </h3>
              <div className="flex-1 flex items-center justify-center bg-gray-100 rounded-md min-h-0">
                <img
                  src={poseImages[currentPose]}
                  alt={currentPose}
                  className="max-h-full max-w-full object-contain p-2"
                />
              </div>
            </div>

            <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm">
              <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">
                {isTraining ? "Training" : "Results"}
              </h3>
              {isTraining ? (
                <div className="text-sm text-gray-700 space-y-1">
                  <div className="flex justify-between">
                    <span>Time Left</span>
                    <span className="font-semibold">{countdown}s</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Samples</span>
                    <span className="font-semibold">{samples}</span>
                  </div>
                  <div className="h-1.5 bg-gray-200 rounded-full mt-1 overflow-hidden">
                    <div
                      className="h-full bg-blue-500 transition-all"
                      style={{ width: `${((10 - countdown) / 10) * 100}%` }}
                    />
                  </div>
                </div>
              ) : countdown === 0 ? (
                <div className="text-sm text-gray-700 space-y-1">
                  <div className="flex justify-between">
                    <span>Score</span>
                    <span className="font-semibold">{score}/10</span>
                  </div>
                  <div className="flex justify-between">
                    <span>IQ Range</span>
                    <span className="font-semibold text-xs">{predictedIQ}</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-gray-500 italic">
                  Start training to measure your score
                </p>
              )}
              <label className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
                <span className="text-xs text-gray-600">Auto-progress</span>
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
              </label>
            </div>
          </div>

          <div className="col-span-9 flex flex-col min-h-0">
            <div className="relative flex-1 bg-gray-100 rounded-lg overflow-hidden border border-gray-200 min-h-0">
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

              {isTraining && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-sm font-medium px-3 py-1.5 rounded-full z-10">
                  Training: {countdown}s
                </div>
              )}
              {!isTraining && isAutoProgressPending && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-green-600 text-white text-sm font-medium px-3 py-1.5 rounded-full z-10">
                  Next pose in 3s...
                </div>
              )}

              {completedPoses.length === poseList.length && (
                <div className="absolute inset-0 bg-white/90 flex items-center justify-center z-20">
                  <div className="text-center">
                    <h2 className="text-xl font-bold text-gray-900 mb-2">
                      Session Complete!
                    </h2>
                    <Button onClick={stopPose}>Finish</Button>
                  </div>
                </div>
              )}
            </div>

            <div className="shrink-0 flex justify-center gap-2 mt-3">
              <Button variant="outline" onClick={stopPose} className="text-sm">
                Back
              </Button>
              <Button
                onClick={startTraining}
                disabled={isTraining}
                className="text-sm bg-blue-600 hover:bg-blue-700"
              >
                {isTraining ? "Training..." : "Start Training"}
              </Button>
              {!isTraining && countdown === 0 && (
                <Button
                  onClick={moveToNextPose}
                  className="text-sm bg-green-600 hover:bg-green-700"
                >
                  {isAutoProgressPending ? "Skip Wait" : "Next Pose"}
                </Button>
              )}
            </div>
          </div>
        </div>

        {showPoseTransition && (
          <div className="fixed inset-0 flex items-center justify-center z-50 bg-white/90">
            <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-lg text-center max-w-xs">
              <h2 className="text-lg font-bold text-gray-900 mb-3">
                Next: {nextPoseName}
              </h2>
              <img
                src={poseImages[nextPoseName]}
                alt={nextPoseName}
                className="h-24 mx-auto object-contain mb-3"
              />
              <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 font-bold text-xl flex items-center justify-center mx-auto">
                {transitionCountdown}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const instructionSteps =
    poseInstructions[currentPose]?.filter((step) => !step.startsWith("Source")) ??
    [];

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      <header className="shrink-0 px-5 py-3 border-b border-gray-200 bg-white">
        <h1 className="text-xl font-bold text-gray-900">Yoga Pose AI Trainer</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Real-time pose feedback — select a pose, read the steps, then start with
          your camera
        </p>
      </header>

      <div className="flex-1 grid grid-cols-12 gap-4 p-4 min-h-0">
        <div className="col-span-3 flex flex-col min-h-0">
          <h2 className="text-xs font-semibold text-gray-500 uppercase mb-2">
            Choose Pose
          </h2>
          <DropDown
            poseList={poseList}
            currentPose={currentPose}
            setCurrentPose={setCurrentPose}
          />

          <div className="mt-4 space-y-2">
            <div className="flex items-start gap-2 text-xs text-gray-600">
              <Camera className="w-3.5 h-3.5 mt-0.5 shrink-0 text-blue-500" />
              <span>Allow camera access when prompted</span>
            </div>
            <div className="flex items-start gap-2 text-xs text-gray-600">
              <Target className="w-3.5 h-3.5 mt-0.5 shrink-0 text-green-500" />
              <span>Skeleton turns green when pose is correct</span>
            </div>
            <div className="flex items-start gap-2 text-xs text-gray-600">
              <Sparkles className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-500" />
              <span>Training mode scores your form over 10 seconds</span>
            </div>
          </div>
        </div>

        <div className="col-span-4 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold text-gray-500 uppercase">
              {currentPose} Preview
            </h2>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={isSpeaking ? stopSpeech : speakInstructions}
            >
              {isSpeaking ? (
                <>
                  <VolumeOff className="w-3 h-3 mr-1" /> Stop
                </>
              ) : (
                <>
                  <Volume2 className="w-3 h-3 mr-1" /> Listen
                </>
              )}
            </Button>
          </div>
          <div className="flex-1 bg-white rounded-lg border border-gray-200 flex items-center justify-center min-h-0">
            <img
              src={poseImages[currentPose]}
              alt={currentPose}
              className="max-h-full max-w-full object-contain p-4"
            />
          </div>
        </div>

        <div className="col-span-5 flex flex-col min-h-0">
          <h2 className="text-xs font-semibold text-gray-500 uppercase mb-2">
            How to do {currentPose}
          </h2>
          <div className="flex-1 bg-white rounded-lg border border-gray-200 p-3 min-h-0 overflow-y-auto">
            <ol className="space-y-1.5">
              {instructionSteps.map((step, index) => (
                <li key={index} className="flex gap-2 text-xs text-gray-700">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold flex items-center justify-center">
                    {index + 1}
                  </span>
                  <span className="leading-snug">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      <footer className="shrink-0 px-5 py-3 border-t border-gray-200 bg-white flex items-center justify-between gap-4">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-500 flex-1">
          {tutorials.slice(0, 3).map((tip, i) => (
            <span key={i}>{tip}</span>
          ))}
        </div>
        <Button
          onClick={startYoga}
          className="shrink-0 bg-blue-600 hover:bg-blue-700 text-white px-8"
        >
          Start Pose
        </Button>
      </footer>
    </div>
  );
}

export default Yoga;