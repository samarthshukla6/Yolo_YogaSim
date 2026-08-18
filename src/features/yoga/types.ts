export type PoseName =
  | "Tree"
  | "Chair"
  | "Cobra"
  | "Warrior"
  | "Dog"
  | "Shoulderstand"
  | "Traingle";

export interface TrainingState {
  isTraining: boolean;
  countdown: number;
  poseDuration: number;
  score: number;
  samples: number;
  predictedIQ: string | null;
}

export interface SessionState {
  currentPose: PoseName;
  completedPoses: PoseName[];
  autoProgress: boolean;
  isAutoProgressPending: boolean;
  showPoseTransition: boolean;
  nextPoseName: PoseName | "";
  transitionCountdown: number;
  poseTime: number;
  bestPerform: number;
}

export interface DetectionState {
  modelsReady: boolean;
  personDetected: boolean;
  currentConfidence: number;
}
