import React from "react";
import { poseImages } from "../../utils/pose_images";

export default function DropDown({ poseList, currentPose, setCurrentPose }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {poseList.map((pose) => (
        <button
          key={pose}
          type="button"
          onClick={() => setCurrentPose(pose)}
          className={`flex flex-col items-center gap-1 p-2 rounded-lg border transition-all ${
            currentPose === pose
              ? "border-blue-500 bg-blue-50 ring-1 ring-blue-200"
              : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
          }`}
        >
          <img
            src={poseImages[pose]}
            alt={pose}
            className="h-10 w-14 object-contain"
          />
          <span className="text-[11px] font-medium text-gray-700 leading-none">
            {pose}
          </span>
        </button>
      ))}
    </div>
  );
}
