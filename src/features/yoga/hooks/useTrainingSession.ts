import { useCallback, useEffect, useRef, useState } from "react";
import {
  AUTO_PROGRESS_DELAY_MS,
  CONFIDENCE_SAMPLE_INTERVAL_MS,
  DEFAULT_POSE_DURATION,
  POSE_LIST,
  TRAINING_TICK_MS,
  TRANSITION_COUNTDOWN_SECONDS,
} from "@/features/yoga/constants";
import {
  calculateTrainingScore,
  predictPerformanceTier,
} from "@/features/yoga/lib/scoring";
import type { PoseName } from "@/features/yoga/types";

interface UseTrainingSessionOptions {
  currentPose: PoseName;
  setCurrentPose: (pose: PoseName) => void;
  poseDuration: number;
  autoProgress: boolean;
  getLatestConfidence: () => number;
}

export function useTrainingSession({
  currentPose,
  setCurrentPose,
  poseDuration,
  autoProgress,
  getLatestConfidence,
}: UseTrainingSessionOptions) {
  const [isTraining, setIsTraining] = useState(false);
  const [countdown, setCountdown] = useState(DEFAULT_POSE_DURATION);
  const [score, setScore] = useState("0");
  const [samples, setSamples] = useState(0);
  const [predictedIQ, setPredictedIQ] = useState<string | null>(null);
  const [completedPoses, setCompletedPoses] = useState<PoseName[]>([]);
  const [autoProgressPending, setAutoProgressPending] = useState(false);
  const [showTransition, setShowTransition] = useState(false);
  const [nextPoseName, setNextPoseName] = useState<PoseName | "">("");
  const [transitionCountdown, setTransitionCountdown] = useState(
    TRANSITION_COUNTDOWN_SECONDS
  );
  const [showConfetti, setShowConfetti] = useState(false);

  const confidenceSamplesRef = useRef<number[]>([]);
  const trainingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const samplingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoProgressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const poseDurationRef = useRef(poseDuration);

  useEffect(() => {
    poseDurationRef.current = poseDuration;
  }, [poseDuration]);

  const clearTrainingTimers = useCallback(() => {
    if (trainingTimerRef.current) clearInterval(trainingTimerRef.current);
    if (samplingTimerRef.current) clearInterval(samplingTimerRef.current);
    trainingTimerRef.current = null;
    samplingTimerRef.current = null;
  }, []);

  const clearAutoProgressTimer = useCallback(() => {
    if (autoProgressTimerRef.current) {
      clearTimeout(autoProgressTimerRef.current);
      autoProgressTimerRef.current = null;
    }
    setAutoProgressPending(false);
  }, []);

  const moveToNextPose = useCallback(() => {
    clearAutoProgressTimer();
    const currentIndex = POSE_LIST.indexOf(currentPose);
    const nextPose = POSE_LIST[(currentIndex + 1) % POSE_LIST.length];
    setNextPoseName(nextPose);
    setShowTransition(true);
    setTransitionCountdown(TRANSITION_COUNTDOWN_SECONDS);
  }, [clearAutoProgressTimer, currentPose]);

  const finishTraining = useCallback(() => {
    const result = calculateTrainingScore(confidenceSamplesRef.current);
    setScore(result.score);
    setSamples(result.sampleCount);
    setPredictedIQ(predictPerformanceTier(Number(result.score)));
    setShowConfetti(true);
    setTimeout(() => setShowConfetti(false), 5000);

    setCompletedPoses((prev) =>
      prev.includes(currentPose) ? prev : [...prev, currentPose]
    );

    if (autoProgress) {
      setAutoProgressPending(true);
      autoProgressTimerRef.current = setTimeout(() => {
        moveToNextPose();
        setAutoProgressPending(false);
        autoProgressTimerRef.current = null;
      }, AUTO_PROGRESS_DELAY_MS);
    }
  }, [autoProgress, currentPose, moveToNextPose]);

  const startTraining = useCallback(() => {
    clearTrainingTimers();
    confidenceSamplesRef.current = [];
    setIsTraining(true);
    setCountdown(poseDurationRef.current);
    setScore("0");
    setSamples(0);
    setPredictedIQ(null);

    samplingTimerRef.current = setInterval(() => {
      confidenceSamplesRef.current.push(getLatestConfidence());
      setSamples(confidenceSamplesRef.current.length);
    }, CONFIDENCE_SAMPLE_INTERVAL_MS);

    trainingTimerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearTrainingTimers();
          setIsTraining(false);
          finishTraining();
          return 0;
        }
        return prev - 1;
      });
    }, TRAINING_TICK_MS);
  }, [clearTrainingTimers, finishTraining, getLatestConfidence]);

  const resetSession = useCallback(() => {
    clearTrainingTimers();
    clearAutoProgressTimer();
    setIsTraining(false);
    setCompletedPoses([]);
    setScore("0");
    setSamples(0);
    setPredictedIQ(null);
    setCountdown(poseDurationRef.current);
    setCurrentPose("Tree");
  }, [clearAutoProgressTimer, clearTrainingTimers, setCurrentPose]);

  const toggleAutoProgress = useCallback((enabled: boolean) => {
    if (!enabled) clearAutoProgressTimer();
  }, [clearAutoProgressTimer]);

  useEffect(() => {
    if (!showTransition) return;

    if (transitionCountdown > 0) {
      const timer = setTimeout(
        () => setTransitionCountdown((prev) => prev - 1),
        TRAINING_TICK_MS
      );
      return () => clearTimeout(timer);
    }

    if (nextPoseName) {
      setCurrentPose(nextPoseName);
      setShowTransition(false);
      setTransitionCountdown(TRANSITION_COUNTDOWN_SECONDS);
      setScore("0");
      setSamples(0);
      setPredictedIQ(null);
      const timer = setTimeout(startTraining, 500);
      return () => clearTimeout(timer);
    }
  }, [
    nextPoseName,
    setCurrentPose,
    showTransition,
    startTraining,
    transitionCountdown,
  ]);

  useEffect(() => {
    return () => {
      clearTrainingTimers();
      clearAutoProgressTimer();
    };
  }, [clearAutoProgressTimer, clearTrainingTimers]);

  return {
    isTraining,
    countdown,
    score,
    samples,
    predictedIQ,
    completedPoses,
    autoProgressPending,
    showTransition,
    nextPoseName,
    transitionCountdown,
    showConfetti,
    startTraining,
    resetSession,
    moveToNextPose,
    toggleAutoProgress,
  };
}
