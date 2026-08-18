import * as poseDetection from "@tensorflow-models/pose-detection";
import * as tf from "@tensorflow/tfjs";
import "@tensorflow/tfjs-backend-webgl";
import { POINTS } from "@/utils/data";

export const POSE_CLASSIFIER_URL =
  "https://models.s3.jp-tok.cloud-object-storage.appdomain.cloud/model.json";

export const POSE_CLASS_NO: Record<string, number> = {
  Chair: 0,
  Cobra: 1,
  Dog: 2,
  No_Pose: 3,
  Shoulderstand: 4,
  Traingle: 5,
  Tree: 6,
  Warrior: 7,
};

let backendInitialized = false;

export async function initTensorFlowBackend(): Promise<void> {
  if (backendInitialized) return;
  await tf.ready();
  await tf.setBackend("webgl");
  backendInitialized = true;
}

export async function createPoseDetector(): Promise<poseDetection.PoseDetector> {
  await initTensorFlowBackend();
  return poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, {
    modelType: poseDetection.movenet.modelType.SINGLEPOSE_THUNDER,
    enableSmoothing: true,
  });
}

export async function loadPoseClassifier(): Promise<tf.LayersModel> {
  await initTensorFlowBackend();
  return tf.loadLayersModel(POSE_CLASSIFIER_URL);
}

function getCenterPoint(
  landmarks: tf.Tensor,
  leftBodypart: number,
  rightBodypart: number
): tf.Tensor {
  const left = tf.gather(landmarks, leftBodypart, 1);
  const right = tf.gather(landmarks, rightBodypart, 1);
  return tf.add(tf.mul(left, 0.5), tf.mul(right, 0.5));
}

function getPoseSize(landmarks: tf.Tensor, torsoSizeMultiplier = 2.5): tf.Tensor {
  const hipsCenter = getCenterPoint(landmarks, POINTS.LEFT_HIP, POINTS.RIGHT_HIP);
  const shouldersCenter = getCenterPoint(
    landmarks,
    POINTS.LEFT_SHOULDER,
    POINTS.RIGHT_SHOULDER
  );
  const torsoSize = tf.norm(tf.sub(shouldersCenter, hipsCenter));
  let poseCenter = getCenterPoint(landmarks, POINTS.LEFT_HIP, POINTS.RIGHT_HIP);
  poseCenter = tf.expandDims(poseCenter, 1);
  poseCenter = tf.broadcastTo(poseCenter, [1, 17, 2]);

  const d = tf.gather(tf.sub(landmarks, poseCenter), 0, 0);
  const maxDist = tf.max(tf.norm(d, "euclidean", 0));

  return tf.maximum(tf.mul(torsoSize, torsoSizeMultiplier), maxDist);
}

function normalizePoseLandmarks(landmarks: tf.Tensor): tf.Tensor {
  let poseCenter = getCenterPoint(landmarks, POINTS.LEFT_HIP, POINTS.RIGHT_HIP);
  poseCenter = tf.expandDims(poseCenter, 1);
  poseCenter = tf.broadcastTo(poseCenter, [1, 17, 2]);
  landmarks = tf.sub(landmarks, poseCenter);

  const poseSize = getPoseSize(landmarks);
  landmarks = tf.div(landmarks, poseSize);
  return landmarks;
}

/** Match original landmarks_to_embedding — no tensor dispose before predict */
export function landmarksToEmbedding(landmarks: number[][]): tf.Tensor {
  const normalized = normalizePoseLandmarks(tf.expandDims(landmarks, 0));
  return tf.reshape(normalized, [1, 34]);
}

/** Model output layer already uses softmax — read class probability directly */
export async function classifyPose(
  classifier: tf.LayersModel,
  landmarks: number[][],
  poseName: string
): Promise<number> {
  const input = landmarksToEmbedding(landmarks);
  const prediction = classifier.predict(input) as tf.Tensor;
  const data = (await prediction.array()) as number[][];
  const classIndex = POSE_CLASS_NO[poseName];
  const raw = classIndex !== undefined ? data[0]?.[classIndex] : 0;
  const confidence = Number.isFinite(raw) ? raw * 100 : 0;
  tf.dispose([input, prediction]);
  return confidence;
}

export async function disposePoseModels(
  detector: poseDetection.PoseDetector | null,
  classifier: tf.LayersModel | null
): Promise<void> {
  detector?.dispose();
  classifier?.dispose();
}
