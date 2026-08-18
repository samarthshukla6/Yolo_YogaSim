import PoseJourney from "@/components/DropDown/PoseJourney";
import { poseImages } from "@/data/pose-images";
import { poseInstructions } from "@/data/pose-instructions";
import { POSE_LIST } from "@/features/yoga/constants";
import type { PoseName } from "@/features/yoga/types";
import { SpeakButton } from "./SessionChrome";

interface InstructionsPanelProps {
  currentPose: PoseName;
  isSpeaking: boolean;
  onSpeak: () => void;
  onStop: () => void;
  variant?: "desktop" | "mobile";
}

export function InstructionsPanel({
  currentPose,
  isSpeaking,
  onSpeak,
  onStop,
  variant = "desktop",
}: InstructionsPanelProps) {
  const steps =
    poseInstructions[currentPose]?.filter((step) => !step.startsWith("Source")) ?? [];

  if (variant === "mobile") {
    const mobileSteps = steps.slice(0, 3);
    return (
      <div className="flex flex-col min-h-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 shrink-0">
          <span className="text-sm font-semibold text-slate-800">{currentPose}</span>
          <SpeakButton isSpeaking={isSpeaking} onSpeak={onSpeak} onStop={onStop} />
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
              {mobileSteps.map((step, i) => (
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
  }

  return (
    <div className="flex flex-col min-h-0 h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 shrink-0 bg-slate-50/50">
        <div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            How to do {currentPose}
          </p>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">{currentPose}</h2>
        </div>
        <SpeakButton isSpeaking={isSpeaking} onSpeak={onSpeak} onStop={onStop} />
      </div>
      <div className="flex-1 overflow-y-auto min-h-0 px-4 py-4">
        <ol className="space-y-4">
          {steps.map((step, i) => (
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
}

interface PoseSidebarProps {
  currentPose: PoseName;
  completedPoses: PoseName[];
  onSelectPose: (pose: PoseName) => void;
}

export function PoseSidebar({
  currentPose,
  completedPoses,
  onSelectPose,
}: PoseSidebarProps) {
  return (
    <div className="flex flex-col gap-2 min-h-0 h-full">
      <div className="shrink-0 bg-white rounded-xl border border-slate-200 shadow-sm p-1.5 w-full">
        <PoseJourney
          poseList={[...POSE_LIST]}
          currentPose={currentPose}
          setCurrentPose={onSelectPose}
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
}
