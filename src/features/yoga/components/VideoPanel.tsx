import Webcam from "react-webcam";
import {
  CONFIDENCE_CORRECT_THRESHOLD,
  CONFIDENCE_PARTIAL_THRESHOLD,
  WEBCAM_CONSTRAINTS,
} from "@/features/yoga/constants";
import { SessionCompleteOverlay } from "./SessionChrome";

interface VideoPanelProps {
  webcamRef: React.RefObject<Webcam | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  videoMirrorRef: React.RefObject<HTMLDivElement | null>;
  currentPose: string;
  modelsReady: boolean;
  personDetected: boolean;
  currentConfidence: number;
  isTraining: boolean;
  countdown: number;
  poseDuration: number;
  samples: number;
  autoProgressPending: boolean;
  sessionComplete: boolean;
  onLoadedMetadata: () => void;
  onResetSession: () => void;
}

export function VideoPanel({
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
  onLoadedMetadata,
  onResetSession,
}: VideoPanelProps) {
  return (
    <div className="relative flex-1 min-h-[40vh] md:min-h-0 rounded-xl overflow-hidden border border-slate-200 shadow-md bg-black">
      <div ref={videoMirrorRef} className="absolute inset-0">
        <Webcam
          ref={webcamRef}
          id="webcam"
          mirrored
          audio={false}
          onLoadedMetadata={onLoadedMetadata}
          videoConstraints={WEBCAM_CONSTRAINTS}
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
              currentConfidence >= CONFIDENCE_CORRECT_THRESHOLD
                ? "bg-green-400"
                : currentConfidence >= CONFIDENCE_PARTIAL_THRESHOLD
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

      {!isTraining && autoProgressPending && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-green-600/90 backdrop-blur text-white text-xs sm:text-sm font-medium px-4 py-1.5 rounded-full z-10">
          Next pose in 3s…
        </div>
      )}

      {sessionComplete && <SessionCompleteOverlay onReset={onResetSession} />}
    </div>
  );
}
