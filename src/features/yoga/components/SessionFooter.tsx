import { Target, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { POSE_DURATION_OPTIONS } from "@/features/yoga/constants";

interface SessionFooterProps {
  isTraining: boolean;
  modelsReady: boolean;
  countdown: number;
  score: string;
  samples: number;
  poseDuration: number;
  autoProgress: boolean;
  onPoseDurationChange: (duration: number) => void;
  onAutoProgressChange: (enabled: boolean) => void;
  onStartTraining: () => void;
  onNextPose: () => void;
}

export function SessionFooter({
  isTraining,
  modelsReady,
  countdown,
  score,
  samples,
  poseDuration,
  autoProgress,
  onPoseDurationChange,
  onAutoProgressChange,
  onStartTraining,
  onNextPose,
}: SessionFooterProps) {
  return (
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
            onChange={(e) => onPoseDurationChange(Number(e.target.value))}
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
            onChange={(e) => onAutoProgressChange(e.target.checked)}
            className="accent-blue-600 rounded"
          />
          Auto
        </label>
        <Button
          size="sm"
          onClick={onStartTraining}
          disabled={isTraining || !modelsReady}
          className="bg-blue-600 hover:bg-blue-700 shadow-sm text-xs sm:text-sm"
        >
          {isTraining ? "Training…" : "Start"}
        </Button>
        {!isTraining && countdown === 0 && (
          <Button
            size="sm"
            variant="outline"
            onClick={onNextPose}
            className="border-green-300 text-green-700 hover:bg-green-50 text-xs sm:text-sm"
          >
            Next
          </Button>
        )}
      </div>
    </footer>
  );
}
