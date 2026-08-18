import React from "react";
import { Check } from "lucide-react";
import { poseImages } from "../../utils/pose_images";

export default function PoseJourney({
  poseList,
  currentPose,
  setCurrentPose,
  completedPoses = [],
  compact = false,
  dense = false,
  narrow = false,
}) {
  const currentIndex = poseList.indexOf(currentPose);

  if (dense) {
    return (
      <div className="flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-1.5 px-0.5 shrink-0">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
            Journey
          </span>
          <span className="text-[10px] text-slate-500 tabular-nums">
            {completedPoses.length}/{poseList.length}
          </span>
        </div>
        <div className="h-1 bg-slate-100 rounded-full overflow-hidden mb-2 shrink-0">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-green-500 transition-all duration-500"
            style={{
              width: `${(completedPoses.length / poseList.length) * 100}%`,
            }}
          />
        </div>

        <div className="flex flex-col gap-0.5">
          {poseList.map((pose, index) => {
            const isActive = currentPose === pose;
            const isDone = completedPoses.includes(pose);

            return (
              <button
                key={pose}
                type="button"
                title={pose}
                onClick={() => setCurrentPose(pose)}
                className={`flex items-center gap-1 py-1 px-1.5 rounded-lg text-left transition-colors w-full ${
                  narrow ? "justify-start" : ""
                } ${
                  isActive
                    ? "bg-blue-50 ring-1 ring-blue-400"
                    : isDone
                    ? "bg-green-50/70 hover:bg-green-50"
                    : "hover:bg-slate-50"
                }`}
              >
                <div
                  className={`shrink-0 rounded-full flex items-center justify-center font-bold ${
                    narrow ? "w-4 h-4 text-[8px]" : "w-5 h-5 text-[9px]"
                  } ${
                    isDone
                      ? "bg-green-500 text-white"
                      : isActive
                      ? "bg-blue-500 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {isDone ? (
                    <Check className={narrow ? "w-2 h-2" : "w-2.5 h-2.5"} strokeWidth={3} />
                  ) : (
                    index + 1
                  )}
                </div>
                <img
                  src={poseImages[pose]}
                  alt={pose}
                  className="h-7 w-8 object-contain shrink-0 rounded"
                />
                <span
                  className={`text-[10px] font-medium truncate flex-1 min-w-0 leading-tight ${
                    isActive
                      ? "text-blue-700"
                      : isDone
                      ? "text-green-700"
                      : "text-slate-600"
                  }`}
                >
                  {pose}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col min-h-0 ${compact ? "" : "flex-1"}`}>
      {!compact && (
        <div className="mb-2 px-0.5 shrink-0">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Your Journey
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {completedPoses.length}/{poseList.length} complete
          </p>
          <div className="mt-1.5 h-1 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-green-500 transition-all duration-500"
              style={{
                width: `${(completedPoses.length / poseList.length) * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      <div className={`flex flex-col ${compact ? "gap-1" : "gap-0.5"}`}>
        {poseList.map((pose, index) => {
          const isActive = currentPose === pose;
          const isDone = completedPoses.includes(pose);

          return (
            <button
              key={pose}
              type="button"
              onClick={() => setCurrentPose(pose)}
              className={`flex items-center gap-2 text-left transition-all rounded-lg ${
                compact ? "p-2" : "py-1.5 px-1.5"
              } ${
                isActive
                  ? "bg-blue-50 ring-1 ring-blue-400"
                  : isDone
                  ? "bg-green-50/80 hover:bg-green-50"
                  : "hover:bg-slate-50"
              }`}
            >
              <div
                className={`shrink-0 flex items-center justify-center rounded-full ${
                  compact ? "w-6 h-6 text-[10px]" : "w-6 h-6 text-[10px]"
                } font-bold ${
                  isDone
                    ? "bg-green-500 text-white"
                    : isActive
                    ? "bg-blue-500 text-white"
                    : index < currentIndex
                    ? "bg-slate-200 text-slate-500"
                    : "bg-slate-100 text-slate-400"
                }`}
              >
                {isDone ? (
                  <Check className="w-3 h-3" strokeWidth={3} />
                ) : (
                  index + 1
                )}
              </div>

              <img
                src={poseImages[pose]}
                alt={pose}
                className={`object-contain shrink-0 rounded ${
                  compact ? "h-9 w-11" : "h-8 w-10"
                }`}
              />
              <span
                className={`font-medium truncate flex-1 ${
                  compact ? "text-xs" : "text-xs"
                } ${
                  isActive
                    ? "text-blue-700"
                    : isDone
                    ? "text-green-700"
                    : "text-slate-700"
                }`}
              >
                {pose}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
