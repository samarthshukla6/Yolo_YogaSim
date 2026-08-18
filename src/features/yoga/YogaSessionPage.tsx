import { useEffect, useState } from "react";
import "@/pages/Yoga.css";
import { SessionFooter } from "@/features/yoga/components/SessionFooter";
import { PoseTransitionModal } from "@/features/yoga/components/PoseTransitionModal";
import { SessionHeader } from "@/features/yoga/components/SessionChrome";
import { DesktopLayout, MobileLayout } from "@/features/yoga/components/YogaLayouts";
import {
  DEFAULT_POSE_DURATION,
  POSE_LIST,
} from "@/features/yoga/constants";
import { usePoseDetection } from "@/features/yoga/hooks/usePoseDetection";
import { usePoseHoldTimer } from "@/features/yoga/hooks/usePoseHoldTimer";
import { usePoseSpeech } from "@/features/yoga/hooks/usePoseSpeech";
import { useTrainingSession } from "@/features/yoga/hooks/useTrainingSession";
import type { PoseName } from "@/features/yoga/types";
import { useIsMobile } from "@/hooks/use-mobile";

export default function YogaSessionPage() {
  const isMobile = useIsMobile();
  const [currentPose, setCurrentPose] = useState<PoseName>("Tree");
  const [poseDuration, setPoseDuration] = useState(DEFAULT_POSE_DURATION);
  const [autoProgress, setAutoProgress] = useState(true);

  const { poseTime, onHoldStart, onHoldTick, onHoldEnd } = usePoseHoldTimer(currentPose);

  const {
    webcamRef,
    canvasRef,
    videoMirrorRef,
    modelsReady,
    personDetected,
    currentConfidence,
    getLatestConfidence,
    syncCanvasSize,
  } = usePoseDetection({
    currentPose,
    isMobile,
    onHoldStart,
    onHoldTick,
    onHoldEnd,
  });

  const {
    isTraining,
    countdown,
    score,
    samples,
    completedPoses,
    autoProgressPending,
    showTransition,
    nextPoseName,
    transitionCountdown,
    startTraining,
    resetSession,
    moveToNextPose,
    toggleAutoProgress,
  } = useTrainingSession({
    currentPose,
    setCurrentPose,
    poseDuration,
    autoProgress,
    getLatestConfidence,
  });

  const { isSpeaking, speakInstructions, stopSpeech } = usePoseSpeech(currentPose);

  useEffect(() => {
    return () => window.speechSynthesis.cancel();
  }, []);

  const sessionComplete = completedPoses.length === POSE_LIST.length;

  const videoProps = {
    webcamRef,
    canvasRef,
    videoMirrorRef,
    currentPose,
    modelsReady,
    personDetected,
    currentConfidence,
    isTraining,
    countdown,
    poseDuration,
    samples,
    autoProgressPending,
    sessionComplete,
    onLoadedMetadata: syncCanvasSize,
    onResetSession: resetSession,
  };

  const instructionProps = {
    currentPose,
    isSpeaking,
    onSpeak: speakInstructions,
    onStop: stopSpeech,
  };

  return (
    <div className="h-screen flex flex-col bg-slate-100 overflow-hidden">
      <SessionHeader
        modelsReady={modelsReady}
        personDetected={personDetected}
        currentConfidence={currentConfidence}
        poseTime={poseTime}
        currentPose={currentPose}
        completedPoses={completedPoses}
        showSequenceProgress={modelsReady}
        isMobile={isMobile}
      />

      {isMobile ? (
        <MobileLayout
          currentPose={currentPose}
          completedPoses={completedPoses}
          onSelectPose={setCurrentPose}
          instructions={instructionProps}
          video={videoProps}
        />
      ) : (
        <DesktopLayout
          currentPose={currentPose}
          completedPoses={completedPoses}
          onSelectPose={setCurrentPose}
          instructions={instructionProps}
          video={videoProps}
        />
      )}

      <SessionFooter
        isTraining={isTraining}
        modelsReady={modelsReady}
        countdown={countdown}
        score={score}
        samples={samples}
        poseDuration={poseDuration}
        autoProgress={autoProgress}
        onPoseDurationChange={setPoseDuration}
        onAutoProgressChange={(enabled) => {
          setAutoProgress(enabled);
          toggleAutoProgress(enabled);
        }}
        onStartTraining={startTraining}
        onNextPose={moveToNextPose}
      />

      {showTransition && (
        <PoseTransitionModal
          nextPoseName={nextPoseName}
          transitionCountdown={transitionCountdown}
        />
      )}
    </div>
  );
}
