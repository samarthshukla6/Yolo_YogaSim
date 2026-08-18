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
import { poseInstructions } from "../utils/data";
import { POINTS, keypointConnections } from "../utils/data";
import { drawPoint, drawSegment, toCanvasCoords } from "../utils/helper";
import { Button } from "@/components/ui/button";
import { Volume2, VolumeOff, Target } from "lucide-react";

// Skeleton colors for video overlay
let skeletonColor = "rgba(255,255,255,0.9)";
let skeletonCorrectColor = "rgb(34,197,94)";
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
let animationFrameId;
let isDetecting = false;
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
  const [personDetected, setPersonDetected] = useState(false);

  const countAudioRef = useRef(null);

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
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    if (trainingInterval) clearInterval(trainingInterval);
    if (samplingInterval) clearInterval(samplingInterval);
    if (countAudioRef.current) {
      countAudioRef.current.pause();
      countAudioRef.current = null;
    }
  }

  const syncCanvasSize = () => {
    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    if (!video?.videoWidth || !canvas) return;

    if (
      canvas.width !== video.videoWidth ||
      canvas.height !== video.videoHeight
    ) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }
  };

  const runMovenet = async () => {
    try {
      const detector = await createPoseDetector();
      const poseClassifier = await loadPoseClassifier();

      detectorRef.current = detector;
      classifierRef.current = poseClassifier;

      countAudioRef.current = new Audio(count);
      countAudioRef.current.loop = true;

      if (interval) clearInterval(interval);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);

      const loop = () => {
        if (!isDetecting) {
          detectPose(detector, poseClassifier, countAudioRef.current);
        }
        animationFrameId = requestAnimationFrame(loop);
      };
      animationFrameId = requestAnimationFrame(loop);

      setShowSequenceProgress(true);
      setCompletedPoses([]);
      setModelsReady(true);
    } catch (error) {
      console.error("Error initializing models:", error);
    }
  };

  const detectPose = async (detector, poseClassifier, countAudio) => {
    if (isDetecting) return;
    if (
      !webcamRef.current?.video ||
      webcamRef.current.video.readyState !== 4 ||
      !canvasRef.current
    ) {
      return;
    }

    isDetecting = true;

    try {
      const video = webcamRef.current.video;
      syncCanvasSize();

      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const cw = canvas.width;
      const ch = canvas.height;

      ctx.clearRect(0, 0, cw, ch);

      const poses = await detector.estimatePoses(video, {
        flipHorizontal: false,
      });

      if (!poses.length || !poses[0]?.keypoints?.length) {
        skeletonColor = "rgba(255,255,255,0.5)";
        setPersonDetected(false);
        setCurrentConfidence(0);
        isDetecting = false;
        return;
      }

      if (!poses.length || !poses[0]?.keypoints?.length) {
        skeletonColor = "rgba(255,255,255,0.5)";
        setPersonDetected(false);
        setCurrentConfidence(0);
        isDetecting = false;
        return;
      }

      setPersonDetected(true);
      const keypoints = poses[0].keypoints;

      // Classifier input: all 17 keypoints in MoveNet order (matches original)
      const classifierInput = keypoints.map((kp) => [kp.x, kp.y]);

      let notDetected = 0;
      keypoints.forEach((keypoint) => {
        if (keypoint.score > 0.3) {
          if (
            keypoint.name !== "left_eye" &&
            keypoint.name !== "right_eye"
          ) {
            const { x, y } = toCanvasCoords(
              keypoint.x,
              keypoint.y,
              vw,
              vh,
              cw,
              ch
            );
            drawPoint(ctx, x, y, 6, skeletonColor);

            const connections = keypointConnections[keypoint.name];
            if (connections) {
              connections.forEach((connection) => {
                const idx = POINTS[connection.toUpperCase()];
                const target = keypoints[idx];
                if (target && target.score > 0.3) {
                  const targetCoords = toCanvasCoords(
                    target.x,
                    target.y,
                    vw,
                    vh,
                    cw,
                    ch
                  );
                  drawSegment(ctx, [x, y], [targetCoords.x, targetCoords.y], skeletonColor);
                }
              });
            }
          }
        } else {
          notDetected += 1;
        }
      });

      // Always classify when a pose is detected (don't gate on notDetected count)
      const confidence = await classifyPose(
        poseClassifier,
        classifierInput,
        currentPoseRef.current
      );

      currentConfidenceValue = confidence;
      setCurrentConfidence(Math.round(confidence));

      if (notDetected > 4) {
        skeletonColor = "rgba(255,255,255,0.7)";
      }

      const isCorrect = confidence > 80;

      if (isCorrect) {
        skeletonColor = skeletonCorrectColor;
        if (!flag) {
          countAudio?.play().catch(() => {});
          setStartingTime(new Date().getTime());
          flag = true;
        }
        setCurrentTime(new Date().getTime());
      } else {
        skeletonColor = "rgba(255,255,255,0.9)";
        flag = false;
        if (countAudio) {
          countAudio.pause();
          countAudio.currentTime = 0;
        }
      }
    } catch (err) {
      console.error("Pose detection error:", err);
    } finally {
      isDetecting = false;
    }
  };

  const startSamplingConfidence = () => {
    confidenceValues = [];

    samplingInterval = setInterval(() => {
      if (isCurrentlyTraining) {
        confidenceValues.push(currentConfidenceValue);
        setSamples(confidenceValues.length);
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
    poseInstructions[currentPose]
      ?.filter((step) => !step.startsWith("Source"))
      .slice(0, 2) ?? [];

  const confidenceColor =
    currentConfidence >= 80
      ? "text-green-600"
      : currentConfidence >= 50
      ? "text-amber-600"
      : "text-gray-500";

  return (
    <div className="h-screen flex flex-col bg-slate-100 overflow-hidden">
      <header className="shrink-0 flex items-center justify-between px-5 py-2.5 bg-white border-b border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight">
            Yoga Pose AI
          </h1>
          <p className="text-xs text-slate-500">
            {modelsReady
              ? personDetected
                ? "Tracking active"
                : "Step into frame"
              : "Loading models…"}
          </p>
        </div>

        <div className="flex items-center gap-5">
          {showSequenceProgress && (
            <div className="hidden md:flex items-center gap-1">
              {poseList.map((pose) => (
                <div
                  key={pose}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    pose === currentPose
                      ? "bg-blue-500"
                      : completedPoses.includes(pose)
                      ? "bg-green-500"
                      : "bg-slate-300"
                  }`}
                  title={pose}
                />
              ))}
            </div>
          )}
          <div className="text-right">
            <div className={`text-2xl font-bold tabular-nums ${confidenceColor}`}>
              {currentConfidence}%
            </div>
            <div className="text-[10px] uppercase tracking-wide text-slate-400">
              confidence
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-semibold tabular-nums text-slate-800">
              {poseTime.toFixed(1)}s
            </div>
            <div className="text-[10px] uppercase tracking-wide text-slate-400">
              hold
            </div>
          </div>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-12 gap-3 p-3 min-h-0">
        {/* Pose list */}
        <div className="col-span-2 flex flex-col min-h-0 bg-white rounded-xl border border-slate-200 shadow-sm p-2">
          <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-1">
            Poses
          </h2>
          <DropDown
            poseList={poseList}
            currentPose={currentPose}
            setCurrentPose={setCurrentPose}
            completedPoses={completedPoses}
          />
        </div>

        {/* Reference + brief steps */}
        <div className="col-span-2 flex flex-col min-h-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-3 pt-2 pb-1">
            <span className="text-xs font-semibold text-slate-700">{currentPose}</span>
            <button
              type="button"
              onClick={isSpeaking ? stopSpeech : speakInstructions}
              className="text-slate-500 hover:text-blue-600 transition-colors"
            >
              {isSpeaking ? <VolumeOff className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center bg-slate-50 mx-2 mb-2 rounded-lg min-h-0">
            <img
              src={poseImages[currentPose]}
              alt={currentPose}
              className="max-h-full max-w-full object-contain p-2"
            />
          </div>
          <div className="px-3 pb-3 space-y-1.5 border-t border-slate-100 pt-2">
            {instructionSteps.map((step, i) => (
              <p key={i} className="text-[11px] text-slate-600 leading-snug line-clamp-2">
                <span className="font-semibold text-blue-600 mr-1">{i + 1}.</span>
                {step}
              </p>
            ))}
          </div>
        </div>

        {/* Live video — largest panel */}
        <div className="col-span-8 flex flex-col min-h-0">
          <div className="relative flex-1 rounded-xl overflow-hidden border border-slate-200 shadow-md bg-black min-h-0">
            {/* Mirror wrapper: both video + canvas flip together — no ghost/double skeleton */}
            <div className="absolute inset-0 scale-x-[-1]">
              <Webcam
                ref={webcamRef}
                id="webcam"
                mirrored={false}
                audio={false}
                videoConstraints={{
                  facingMode: "user",
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                }}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <canvas
                ref={canvasRef}
                id="my-canvas"
                className="absolute inset-0 w-full h-full pointer-events-none"
              />
            </div>

            {/* Overlays — outside mirror wrapper so text reads normally */}
            <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
              <span className="bg-black/50 backdrop-blur-sm text-white text-xs font-medium px-2.5 py-1 rounded-full">
                {currentPose}
              </span>
              {!personDetected && modelsReady && (
                <span className="bg-amber-500/90 text-white text-xs px-2.5 py-1 rounded-full">
                  No body detected
                </span>
              )}
            </div>

            {/* Confidence bar */}
            <div className="absolute top-3 right-3 z-10 w-36">
              <div className="bg-black/50 backdrop-blur-sm rounded-full h-2 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 rounded-full ${
                    currentConfidence >= 80
                      ? "bg-green-400"
                      : currentConfidence >= 50
                      ? "bg-amber-400"
                      : "bg-slate-400"
                  }`}
                  style={{ width: `${Math.min(currentConfidence, 100)}%` }}
                />
              </div>
              <p className="text-white text-[10px] text-right mt-1 font-medium">
                {currentConfidence}% match
              </p>
            </div>

            {!modelsReady && (
              <div className="absolute inset-0 bg-slate-900/80 flex items-center justify-center z-20">
                <div className="text-center">
                  <div className="w-8 h-8 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto mb-2" />
                  <p className="text-white text-sm">Loading AI models…</p>
                </div>
              </div>
            )}

            {isTraining && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-3">
                <div className="bg-blue-600/90 backdrop-blur text-white text-sm font-medium px-4 py-1.5 rounded-full">
                  Training · {countdown}s left
                </div>
                <div className="bg-black/60 backdrop-blur text-white text-sm font-medium px-3 py-1.5 rounded-full">
                  {currentConfidence}% · {samples} samples
                </div>
              </div>
            )}
            {!isTraining && isAutoProgressPending && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-green-600/90 backdrop-blur text-white text-sm font-medium px-4 py-1.5 rounded-full z-10">
                Next pose in 3s…
              </div>
            )}

            {completedPoses.length === poseList.length && (
              <div className="absolute inset-0 bg-white/95 flex items-center justify-center z-20">
                <div className="text-center">
                  <h2 className="text-xl font-bold text-slate-900 mb-3">All done!</h2>
                  <Button onClick={resetSession}>Start over</Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="shrink-0 px-5 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-5 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-green-500" />
            Green skeleton = correct pose
          </span>
          {isTraining && (
            <span className="text-blue-600 font-medium">Samples: {samples}</span>
          )}
          {!isTraining && countdown === 0 && Number(score) > 0 && (
            <span className="font-medium text-slate-700">
              Score {score}/10
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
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
              className="accent-blue-600 rounded"
            />
            Auto-next
          </label>
          <Button
            size="sm"
            onClick={startTraining}
            disabled={isTraining || !modelsReady}
            className="bg-blue-600 hover:bg-blue-700 shadow-sm"
          >
            {isTraining ? "Training…" : "Start Training"}
          </Button>
          {!isTraining && countdown === 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={moveToNextPose}
              className="border-green-300 text-green-700 hover:bg-green-50"
            >
              {isAutoProgressPending ? "Skip" : "Next Pose"}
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