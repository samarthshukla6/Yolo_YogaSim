import { Volume2, VolumeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { POSE_LIST } from "@/features/yoga/constants";
import type { PoseName } from "@/features/yoga/types";

interface SpeakButtonProps {
  isSpeaking: boolean;
  onSpeak: () => void;
  onStop: () => void;
}

export function SpeakButton({ isSpeaking, onSpeak, onStop }: SpeakButtonProps) {
  return (
    <button
      type="button"
      onClick={isSpeaking ? onStop : onSpeak}
      className="text-slate-500 hover:text-blue-600 transition-colors p-1 shrink-0"
      aria-label="Listen to instructions"
    >
      {isSpeaking ? <VolumeOff className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
    </button>
  );
}

interface SessionHeaderProps {
  modelsReady: boolean;
  personDetected: boolean;
  currentConfidence: number;
  poseTime: number;
  currentPose: string;
  completedPoses: PoseName[];
  showSequenceProgress: boolean;
  isMobile: boolean;
}

export function SessionHeader({
  modelsReady,
  personDetected,
  currentConfidence,
  poseTime,
  currentPose,
  completedPoses,
  showSequenceProgress,
  isMobile,
}: SessionHeaderProps) {
  const confidenceColor =
    currentConfidence >= 80
      ? "text-green-600"
      : currentConfidence >= 50
      ? "text-amber-600"
      : "text-gray-500";

  return (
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
            {POSE_LIST.map((pose) => (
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
  );
}

interface SessionCompleteOverlayProps {
  onReset: () => void;
}

export function SessionCompleteOverlay({ onReset }: SessionCompleteOverlayProps) {
  return (
    <div className="absolute inset-0 bg-white/95 flex items-center justify-center z-20">
      <div className="text-center">
        <h2 className="text-xl font-bold text-slate-900 mb-3">All done!</h2>
        <Button onClick={onReset}>Start over</Button>
      </div>
    </div>
  );
}
