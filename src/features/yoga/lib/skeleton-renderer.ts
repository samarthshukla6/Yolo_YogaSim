import type { Keypoint } from "@tensorflow-models/pose-detection";
import {
  KEYPOINT_CONNECTIONS,
  KEYPOINT_INDEX,
} from "@/data/keypoints";
import {
  CONFIDENCE_CORRECT_THRESHOLD,
  KEYPOINT_VISIBILITY_THRESHOLD,
  MAX_HIDDEN_KEYPOINTS,
  SKELETON_COLORS,
  SKELETON_STYLE,
} from "@/features/yoga/constants";

const EXCLUDED_KEYPOINTS = new Set(["left_eye", "right_eye"]);

export function syncCanvasToVideo(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement
): void {
  if (
    canvas.width !== video.videoWidth ||
    canvas.height !== video.videoHeight
  ) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }
}

export function drawSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  keypoints: Keypoint[],
  color: string
): void {
  const { width: cw, height: ch } = ctx.canvas;
  const { jointRadius, boneWidth, jointOutlineWidth } = SKELETON_STYLE;

  ctx.clearRect(0, 0, cw, ch);
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-cw, 0);

  for (const keypoint of keypoints) {
    if (
      keypoint.score! <= KEYPOINT_VISIBILITY_THRESHOLD ||
      EXCLUDED_KEYPOINTS.has(keypoint.name ?? "")
    ) {
      continue;
    }

    drawJoint(ctx, keypoint.x, keypoint.y, jointRadius, color, jointOutlineWidth);

    const connections = KEYPOINT_CONNECTIONS[keypoint.name ?? ""];
    if (!connections) continue;

    for (const connection of connections) {
      const idx = KEYPOINT_INDEX[connection.toUpperCase() as keyof typeof KEYPOINT_INDEX];
      const target = keypoints[idx];
      if (!target || target.score! <= KEYPOINT_VISIBILITY_THRESHOLD) continue;

      drawBone(
        ctx,
        keypoint.x,
        keypoint.y,
        target.x,
        target.y,
        color,
        boneWidth
      );
    }
  }

  ctx.restore();
}

function drawJoint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  outlineWidth: number
): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = outlineWidth;
  ctx.fill();
  ctx.stroke();
}

function drawBone(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth: number
): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.strokeStyle = color;
  ctx.stroke();
}

export function countHiddenKeypoints(keypoints: Keypoint[]): number {
  return keypoints.filter((kp) => kp.score! <= KEYPOINT_VISIBILITY_THRESHOLD).length;
}

export function resolveSkeletonColor(
  confidence: number,
  hiddenKeypointCount: number
): string {
  if (confidence > CONFIDENCE_CORRECT_THRESHOLD) return SKELETON_COLORS.correct;
  if (hiddenKeypointCount > MAX_HIDDEN_KEYPOINTS) return SKELETON_COLORS.partial;
  return SKELETON_COLORS.default;
}
