import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import PoseJourney from "@/components/DropDown/PoseJourney";
import { POSE_LIST } from "@/features/yoga/constants";
import type { PoseName } from "@/features/yoga/types";
import { InstructionsPanel, PoseSidebar } from "./PoseGuidePanels";
import { VideoPanel } from "./VideoPanel";
import type { ComponentProps } from "react";

type VideoPanelProps = ComponentProps<typeof VideoPanel>;

interface DesktopLayoutProps {
  currentPose: PoseName;
  completedPoses: PoseName[];
  onSelectPose: (pose: PoseName) => void;
  instructions: ComponentProps<typeof InstructionsPanel>;
  video: VideoPanelProps;
}

export function DesktopLayout({
  currentPose,
  completedPoses,
  onSelectPose,
  instructions,
  video,
}: DesktopLayoutProps) {
  return (
    <div className="grid flex-1 grid-cols-12 gap-3 p-3 min-h-0">
      <div className="col-span-2 flex flex-col min-h-0">
        <PoseSidebar
          currentPose={currentPose}
          completedPoses={completedPoses}
          onSelectPose={onSelectPose}
        />
      </div>
      <div className="col-span-3 flex flex-col min-h-0">
        <InstructionsPanel {...instructions} variant="desktop" />
      </div>
      <div className="col-span-7 flex flex-col min-h-0">
        <VideoPanel {...video} />
      </div>
    </div>
  );
}

interface MobileLayoutProps {
  currentPose: PoseName;
  completedPoses: PoseName[];
  onSelectPose: (pose: PoseName) => void;
  instructions: ComponentProps<typeof InstructionsPanel>;
  video: VideoPanelProps;
}

export function MobileLayout({
  currentPose,
  completedPoses,
  onSelectPose,
  instructions,
  video,
}: MobileLayoutProps) {
  const [journeyOpen, setJourneyOpen] = useState(false);

  return (
    <div className="flex flex-1 flex-col gap-2 p-2 min-h-0 overflow-hidden">
      <div className="flex-[2] min-h-0 flex flex-col">
        <VideoPanel {...video} />
      </div>
      <div className="shrink-0 max-h-[28vh]">
        <InstructionsPanel {...instructions} variant="mobile" />
      </div>
      <div className="shrink-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setJourneyOpen((open) => !open)}
          className="w-full flex items-center justify-between px-3 py-2.5 text-left"
        >
          <div>
            <p className="text-xs font-bold text-slate-700">Pose Journey</p>
            <p className="text-[10px] text-slate-500">
              {completedPoses.length}/{POSE_LIST.length} done · {currentPose} active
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
              poseList={[...POSE_LIST]}
              currentPose={currentPose}
              setCurrentPose={(pose) => {
                onSelectPose(pose);
                setJourneyOpen(false);
              }}
              completedPoses={completedPoses}
              compact
            />
          </div>
        )}
      </div>
    </div>
  );
}
