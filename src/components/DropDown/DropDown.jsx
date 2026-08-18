import React from "react";
import { poseImages } from "../../utils/pose_images";

export default function DropDown({ poseList, currentPose, setCurrentPose, completedPoses = [] }) {
  return (
    <div className="flex flex-col gap-1 overflow-y-auto min-h-0 flex-1">
      {poseList.map((pose) => {
        const isActive = currentPose === pose;
        const isDone = completedPoses.includes(pose);

        return (
          <button
            key={pose}
            type="button"
            onClick={() => setCurrentPose(pose)}
            className={`flex items-center gap-2 p-1.5 rounded-lg text-left transition-all ${
              isActive
                ? "bg-blue-50 ring-1 ring-blue-400 shadow-sm"
                : isDone
                ? "bg-green-50 hover:bg-green-100"
                : "hover:bg-slate-50"
            }`}
          >
            <img
              src={poseImages[pose]}
              alt={pose}
              className="h-9 w-11 object-contain shrink-0 rounded"
            />
            <span
              className={`text-xs font-medium truncate ${
                isActive ? "text-blue-700" : isDone ? "text-green-700" : "text-slate-700"
              }`}
            >
              {pose}
            </span>
          </button>
        );
      })}
    </div>
  );
}
