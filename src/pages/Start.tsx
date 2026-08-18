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
import PoseJourney from "../components/DropDown/PoseJourney";
import { useIsMobile } from "@/hooks/use-mobile";
import { poseImages } from "../utils/pose_images";
import { poseInstructions } from "../utils/data";
import { POINTS, keypointConnections } from "../utils/data";
import { drawPoint, drawSegment } from "../utils/helper";
import { Button } from "@/components/ui/button";
import { Volume2, VolumeOff, Target, ChevronDown, ChevronUp, Timer } from "lucide-react";

const POSE_DURATION_OPTIONS = [5, 10, 15, 20, 30];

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
  const videoMirrorRef = useRef(null);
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
  const [poseDuration, setPoseDuration] = useState(10);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const isMobile = useIsMobile();
  const [score, setScore] = useState(0);
  const [isTraining, setIsTraining] = useState(false);
  const [samples, setSamples] = useState(0);
  const [currentConfidence, setCurrentConfidence] = useState(0);
  const [predictedIQ, setPredictedIQ] = useState(null);

  const currentPoseRef = useRef(currentPose);
  const countdownRef = useRef(countdown);
  const poseDurationRef = useRef(poseDuration);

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
    poseDurationRef.current = poseDuration;
  }, [poseDuration]);

  useEffect(() => {
    runMovenet();
    return () => window.speechSynthesis.cancel();
  }, []);

  useEffect(() => {
    const mirror = videoMirrorRef.current;
    if (!mirror) return;

    const onResize = () => syncCanvasSize();
    const observer = new ResizeObserver(onResize);
    observer.observe(mirror);
    window.addEventListener("resize", onResize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [modelsReady, isMobile]);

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

    // Match canvas bitmap to video stream — CSS object-cover scales both identically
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
      if (!ctx) {
        isDetecting = false;
        return;
      }

      const cw = canvas.width;
      const ch = canvas.height;

      if (cw <= 0 || ch <= 0) {
        isDetecting = false;
        return;
      }

      const poses = await detector.estimatePoses(video, {
        flipHorizontal: false,
      });

      if (!poses.length || !poses[0]?.keypoints?.length) {
        skeletonColor = "rgb(255,255,255)";
        ctx.clearRect(0, 0, cw, ch);
        setPersonDetected(false);
        setCurrentConfidence(0);
        isDetecting = false;
        return;
      }

      setPersonDetected(true);
      const keypoints = poses[0].keypoints;
      const classifierInput = keypoints.map((kp) => [kp.x, kp.y]);

      let notDetected = 0;
      keypoints.forEach((kp) => {
        if (kp.score <= 0.3) notDetected += 1;
      });

      let frameColor =
        notDetected > 4 ? "rgb(200,200,200)" : "rgb(255,255,255)";

      let confidence = 0;
      try {
        confidence = await classifyPose(
          poseClassifier,
          classifierInput,
          currentPoseRef.current
        );
      } catch (classifyErr) {
        console.error("Pose classification error:", classifyErr);
      }

      currentConfidenceValue = confidence;
      setCurrentConfidence(Math.round(confidence));

      const isCorrect = confidence > 80;
      if (isCorrect) {
        frameColor = skeletonCorrectColor;
        if (!flag) {
          countAudio?.play().catch(() => {});
          setStartingTime(new Date().getTime());
          flag = true;
        }
        setCurrentTime(new Date().getTime());
      } else {
        flag = false;
        if (countAudio) {
          countAudio.pause();
          countAudio.currentTime = 0;
        }
      }

      skeletonColor = frameColor;

      const jointRadius = 5;
      const boneWidth = 3;

      ctx.clearRect(0, 0, cw, ch);
      ctx.save();
      ctx.scale(-1, 1);
      ctx.translate(-cw, 0);

      keypoints.forEach((keypoint) => {
        if (keypoint.score > 0.3) {
          if (
            keypoint.name !== "left_eye" &&
            keypoint.name !== "right_eye"
          ) {
            drawPoint(ctx, keypoint.x, keypoint.y, jointRadius, frameColor, 1);

            const connections = keypointConnections[keypoint.name];
            if (connections) {
              connections.forEach((connection) => {
                const idx = POINTS[connection.toUpperCase()];
                const target = keypoints[idx];
                if (target && target.score > 0.3) {
                  drawSegment(
                    ctx,
                    [keypoint.x, keypoint.y],
                    [target.x, target.y],
                    frameColor,
                    boneWidth
                  );
                }
              });
            }
          }
        }
      });

      ctx.restore();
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

    setCountdown(poseDurationRef.current);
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
    setCountdown(poseDurationRef.current);
    setCurrentPose("Tree");
  };

  const allInstructionSteps =
    poseInstructions[currentPose]?.filter(
      (step) => !step.startsWith("Source")
    ) ?? [];
  const mobileInstructionSteps = allInstructionSteps.slice(0, 3);

  const confidenceColor =
    currentConfidence >= 80
      ? "text-green-600"
      : currentConfidence >= 50
      ? "text-amber-600"
      : "text-gray-500";

  const videoPanel = (
    <div className="relative flex-1 min-h-[40vh] md:min-h-0 rounded-xl overflow-hidden border border-slate-200 shadow-md bg-black">
      <div ref={videoMirrorRef} className="absolute inset-0">
        <Webcam
          ref={webcamRef}
          id="webcam"
          mirrored={true}
          audio={false}
          onLoadedMetadata={syncCanvasSize}
          videoConstraints={{
            facingMode: "user",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }}
          className="absolute inset-0 w-full h-full object-cover z-[1]"
        />
        <canvas
          ref={canvasRef}
          id="my-canvas"
          className="absolute inset-0 w-full h-full pointer-events-none object-cover z-[2]"
        />
      </div>

      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <span className="bg-black/50 backdrop-blur-sm text-white text-xs font-medium px-2.5 py-1 rounded-full">
          {currentPose}
        </span>
        {!personDetected && modelsReady && (
          <span className="bg-amber-500/90 text-white text-xs px-2.5 py-1 rounded-full">
            Step into frame
          </span>
        )}
      </div>

      <div className="absolute top-3 right-3 z-10 w-28 sm:w-36">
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
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-wrap justify-center items-center gap-2 px-2">
          <div className="bg-blue-600/90 backdrop-blur text-white text-xs sm:text-sm font-medium px-3 py-1.5 rounded-full">
            {countdown}s · {poseDuration}s
          </div>
          <div className="bg-black/60 backdrop-blur text-white text-xs sm:text-sm font-medium px-3 py-1.5 rounded-full">
            {currentConfidence}% · {samples} samples
          </div>
        </div>
      )}
      {!isTraining && isAutoProgressPending && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-green-600/90 backdrop-blur text-white text-xs sm:text-sm font-medium px-4 py-1.5 rounded-full z-10">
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
  );

  const speakButton = (
    <button
      type="button"
      onClick={isSpeaking ? stopSpeech : speakInstructions}
      className="text-slate-500 hover:text-blue-600 transition-colors p-1 shrink-0"
      aria-label="Listen to instructions"
    >
      {isSpeaking ? <VolumeOff className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
    </button>
  );

  const mobilePoseInfoPanel = (
    <div className="flex flex-col min-h-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 shrink-0">
        <span className="text-sm font-semibold text-slate-800">{currentPose}</span>
        {speakButton}
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="shrink-0 w-28 sm:w-36 flex items-center justify-center bg-slate-50">
          <img
            src={poseImages[currentPose]}
            alt={currentPose}
            className="max-h-24 max-w-full object-contain p-2"
          />
        </div>
        <div className="flex-1 px-3 py-2 overflow-y-auto min-h-0">
          <ol className="space-y-1.5">
            {mobileInstructionSteps.map((step, i) => (
              <li key={i} className="text-[11px] sm:text-xs text-slate-600 leading-snug">
                <span className="font-semibold text-blue-600 mr-1">{i + 1}.</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );

  const desktopInstructionsPanel = (
    <div className="flex flex-col min-h-0 h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 shrink-0 bg-slate-50/50">
        <div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            How to do {currentPose}
          </p>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">{currentPose}</h2>
        </div>
        {speakButton}
      </div>
      <div className="flex-1 overflow-y-auto min-h-0 px-4 py-4">
        <ol className="space-y-4">
          {allInstructionSteps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="shrink-0 w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <p className="text-sm text-slate-700 leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );

  const desktopPoseSidebar = (
    <div className="flex flex-col gap-2 min-h-0 h-full">
      <div className="shrink-0 bg-white rounded-xl border border-slate-200 shadow-sm p-1.5 w-full">
        <PoseJourney
          poseList={poseList}
          currentPose={currentPose}
          setCurrentPose={setCurrentPose}
          completedPoses={completedPoses}
          dense
          narrow
        />
      </div>
      <div className="flex-1 min-h-[120px] bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 pt-2 shrink-0">
          Reference
        </p>
        <div className="flex-1 flex items-center justify-center p-3 min-h-0">
          <img
            src={poseImages[currentPose]}
            alt={currentPose}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-screen flex flex-col bg-slate-100 overflow-hidden">
      <header className="shrink-0 flex items-center justify-between px-4 sm:px-5 py-2 bg-white border-b border-slate-200 shadow-sm gap-3">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
            Yoga Pose AI
          </h1>
          <p className="text-[10px] sm:text-xs text-slate-500 truncate">
            {modelsReady
              ? personDetected
                ? "Tracking active"
                : "Step into frame"
              : "Loading models…"}
          </p>
        </div>

        <div className="flex items-center gap-3 sm:gap-5 shrink-0">
          {showSequenceProgress && !isMobile && (
            <div className="hidden lg:flex items-center gap-1">
              {poseList.map((pose) => (
                <div
                  key={pose}
                  className={`w-2 h-2 rounded-full ${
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
            <div className={`text-xl sm:text-2xl font-bold tabular-nums ${confidenceColor}`}>
              {currentConfidence}%
            </div>
            <div className="text-[10px] uppercase tracking-wide text-slate-400 hidden sm:block">
              confidence
            </div>
          </div>
          <div className="text-right hidden sm:block">
            <div className="text-lg font-semibold tabular-nums text-slate-800">
              {poseTime.toFixed(1)}s
            </div>
            <div className="text-[10px] uppercase tracking-wide text-slate-400">hold</div>
          </div>
        </div>
      </header>

      {isMobile ? (
        /* Mobile layout — single video instance so refs attach to visible feed */
        <div className="flex flex-1 flex-col gap-2 p-2 min-h-0 overflow-hidden">
          <div className="flex-[2] min-h-0 flex flex-col">{videoPanel}</div>
          <div className="shrink-0 max-h-[28vh]">{mobilePoseInfoPanel}</div>
          <div className="shrink-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setJourneyOpen(!journeyOpen)}
              className="w-full flex items-center justify-between px-3 py-2.5 text-left"
            >
              <div>
                <p className="text-xs font-bold text-slate-700">Pose Journey</p>
                <p className="text-[10px] text-slate-500">
                  {completedPoses.length}/{poseList.length} done · {currentPose} active
                </p>
              </div>
              {journeyOpen ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {journeyOpen && (
              <div className="px-2 pb-2 max-h-40 overflow-y-auto border-t border-slate-100">
                <PoseJourney
                  poseList={poseList}
                  currentPose={currentPose}
                  setCurrentPose={(p) => {
                    setCurrentPose(p);
                    setJourneyOpen(false);
                  }}
                  completedPoses={completedPoses}
                  compact
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Desktop — narrow pose list + big reference | bullet instructions | camera */
        <div className="grid flex-1 grid-cols-12 gap-3 p-3 min-h-0">
          <div className="col-span-2 flex flex-col min-h-0">{desktopPoseSidebar}</div>
          <div className="col-span-3 flex flex-col min-h-0">{desktopInstructionsPanel}</div>
          <div className="col-span-7 flex flex-col min-h-0">{videoPanel}</div>
        </div>
      )}

      <footer className="shrink-0 px-3 sm:px-5 py-2 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 sm:gap-5 text-[10px] sm:text-xs text-slate-500">
          <span className="hidden sm:flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-green-500" />
            Green = correct
          </span>
          {isTraining && (
            <span className="text-blue-600 font-medium">{samples} samples</span>
          )}
          {!isTraining && countdown === 0 && Number(score) > 0 && (
            <span className="font-medium text-slate-700">Score {score}/10</span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-end">
          <div className="flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            <select
              value={poseDuration}
              onChange={(e) => setPoseDuration(Number(e.target.value))}
              disabled={isTraining}
              className="text-xs border border-slate-200 rounded-md px-2 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-400 disabled:opacity-50"
              aria-label="Seconds per pose"
            >
              {POSE_DURATION_OPTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}s / pose
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-1 text-[10px] sm:text-xs text-slate-600 cursor-pointer">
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
            Auto
          </label>
          <Button
            size="sm"
            onClick={startTraining}
            disabled={isTraining || !modelsReady}
            className="bg-blue-600 hover:bg-blue-700 shadow-sm text-xs sm:text-sm"
          >
            {isTraining ? "Training…" : "Start"}
          </Button>
          {!isTraining && countdown === 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={moveToNextPose}
              className="border-green-300 text-green-700 hover:bg-green-50 text-xs sm:text-sm"
            >
              Next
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