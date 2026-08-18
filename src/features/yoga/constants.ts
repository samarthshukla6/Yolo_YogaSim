import type { PoseName } from "./types";

export const POSE_LIST: readonly PoseName[] = [
  "Tree",
  "Chair",
  "Cobra",
  "Warrior",
  "Dog",
  "Shoulderstand",
  "Traingle",
] as const;

export const POSE_DURATION_OPTIONS = [5, 10, 15, 20, 30] as const;

export const DEFAULT_POSE_DURATION = 10;
export const CONFIDENCE_CORRECT_THRESHOLD = 80;
export const CONFIDENCE_PARTIAL_THRESHOLD = 50;
export const KEYPOINT_VISIBILITY_THRESHOLD = 0.3;
export const MAX_HIDDEN_KEYPOINTS = 4;
export const TRANSITION_COUNTDOWN_SECONDS = 3;
export const AUTO_PROGRESS_DELAY_MS = 3000;
export const CONFIDENCE_SAMPLE_INTERVAL_MS = 100;
export const TRAINING_TICK_MS = 1000;

export const SKELETON_COLORS = {
  default: "rgb(255,255,255)",
  partial: "rgb(200,200,200)",
  correct: "rgb(34,197,94)",
} as const;

export const SKELETON_STYLE = {
  jointRadius: 5,
  boneWidth: 3,
  jointOutlineWidth: 1,
} as const;

export const WEBCAM_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: "user",
  width: { ideal: 1280 },
  height: { ideal: 720 },
};

export const POSE_CLASSIFIER_URL =
  "https://models.s3.jp-tok.cloud-object-storage.appdomain.cloud/model.json";

export const POSE_CLASS_NO: Record<PoseName | "No_Pose", number> = {
  Chair: 0,
  Cobra: 1,
  Dog: 2,
  No_Pose: 3,
  Shoulderstand: 4,
  Traingle: 5,
  Tree: 6,
  Warrior: 7,
};
