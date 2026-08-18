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

  try {
    await import("@tensorflow/tfjs-backend-webgpu");
    const webgpuReady = await tf.setBackend("webgpu");
    if (!webgpuReady) {
      await tf.setBackend("webgl");
    }
  } catch {
    await tf.setBackend("webgl");
  }

  // Prefer WebGL for consistent pose inference across browsers
  if (tf.getBackend() === "webgpu") {
    await tf.setBackend("webgl");
  }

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

function getPoseSize(
  landmarks: tf.Tensor,
  torsoSizeMultiplier = 2.5
): tf.Tensor {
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

  const poseSize = tf.maximum(
    tf.mul(torsoSize, torsoSizeMultiplier),
    maxDist
  );

  tf.dispose([hipsCenter, shouldersCenter, torsoSize, poseCenter, d, maxDist]);
  return poseSize;
}

function normalizePoseLandmarks(landmarks: tf.Tensor): tf.Tensor {
  let poseCenter = getCenterPoint(landmarks, POINTS.LEFT_HIP, POINTS.RIGHT_HIP);
  poseCenter = tf.expandDims(poseCenter, 1);
  poseCenter = tf.broadcastTo(poseCenter, [1, 17, 2]);
  landmarks = tf.sub(landmarks, poseCenter);

  const poseSize = getPoseSize(landmarks);
  landmarks = tf.div(landmarks, poseSize);

  tf.dispose([poseCenter, poseSize]);
  return landmarks;
}

export function landmarksToEmbedding(
  landmarks: number[][]
): tf.Tensor {
  const tensor = tf.tensor(landmarks, [1, 17, 2]);
  const normalized = normalizePoseLandmarks(tensor);
  const embedding = tf.reshape(normalized, [1, 34]);

  tf.dispose([tensor, normalized]);
  return embedding;
}

export async function classifyPose(
  classifier: tf.LayersModel,
  landmarks: number[][],
  poseName: string
): Promise<{ confidence: number; detected: boolean }> {
  const input = landmarksToEmbedding(landmarks);
  const prediction = classifier.predict(input) as tf.Tensor;
  const data = await prediction.data();
  const classIndex = POSE_CLASS_NO[poseName];
  const raw = classIndex !== undefined ? data[classIndex] : 0;
  const confidence = Number.isFinite(raw) ? raw * 100 : 0;

  tf.dispose([input, prediction]);
  return { confidence, detected: confidence > 0 };
}

export async function disposePoseModels(
  detector: poseDetection.PoseDetector | null,
  classifier: tf.LayersModel | null
): Promise<void> {
  if (detector) {
    detector.dispose();
  }
  if (classifier) {
    classifier.dispose();
  }
}
