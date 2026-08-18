import { poseImages } from "@/data/pose-images";
import type { PoseName } from "@/features/yoga/types";

interface PoseTransitionModalProps {
  nextPoseName: PoseName | "";
  transitionCountdown: number;
}

export function PoseTransitionModal({
  nextPoseName,
  transitionCountdown,
}: PoseTransitionModalProps) {
  if (!nextPoseName) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-white/90">
      <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-lg text-center max-w-xs">
        <h2 className="text-base font-bold text-gray-900 mb-2">Next: {nextPoseName}</h2>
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
  );
}
