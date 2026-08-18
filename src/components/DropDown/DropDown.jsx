import React from "react";
import { poseImages } from "../../utils/pose_images";

export default function DropDown({ poseList, currentPose, setCurrentPose, completedPoses = [] }) {
  return (
    <div className="flex flex-col gap-1 overflow-y-auto min-h-0">
      {poseList.map((pose) => {
        const isActive = currentPose === pose;
        const isDone = completedPoses.includes(pose);

        return (
          <button
            key={pose}
            type="button"
            onClick={() => setCurrentPose(pose)}
            className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-all ${
              isActive
                ? "border-blue-500 bg-blue-50 ring-1 ring-blue-200"
                : isDone
                ? "border-green-300 bg-green-50"
                : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
            }`}
          >
            <img
              src={poseImages[pose]}
              alt={pose}
              className="h-10 w-12 object-contain shrink-0"
            />
            <div className="min-w-0 flex-1">
              <span className="text-xs font-semibold text-gray-800 block truncate">
                {pose}
              </span>
              {isDone && (
                <span className="text-[10px] text-green-600">Completed</span>
              )}
            </div>
            {isActive && (
              <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
            )}
          </button>
        );
      })}
    </div>
  );
}
