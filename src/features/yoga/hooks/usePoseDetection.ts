import { useCallback, useEffect, useRef, useState } from "react";
import type Webcam from "react-webcam";
import type * as poseDetection from "@tensorflow-models/pose-detection";
import type * as tf from "@tensorflow/tfjs";
import { count as countAudioSrc } from "@/utils/music";
import {
  CONFIDENCE_CORRECT_THRESHOLD,
} from "@/features/yoga/constants";
import {
  classifyPose,
  createPoseDetector,
  disposePoseModels,
  loadPoseClassifier,
} from "@/features/yoga/lib/pose-detection";
import {
  countHiddenKeypoints,
  drawSkeletonOverlay,
  resolveSkeletonColor,
  syncCanvasToVideo,
} from "@/features/yoga/lib/skeleton-renderer";
import type { PoseName } from "@/features/yoga/types";

interface UsePoseDetectionOptions {
  currentPose: PoseName;
  isMobile: boolean;
  onHoldStart: () => void;
  onHoldTick: () => void;
  onHoldEnd: () => void;
}

interface UsePoseDetectionReturn {
  webcamRef: React.RefObject<Webcam | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  videoMirrorRef: React.RefObject<HTMLDivElement | null>;
  modelsReady: boolean;
  personDetected: boolean;
  currentConfidence: number;
  getLatestConfidence: () => number;
  syncCanvasSize: () => void;
}

export function usePoseDetection({
  currentPose,
  isMobile,
  onHoldStart,
  onHoldTick,
  onHoldEnd,
}: UsePoseDetectionOptions): UsePoseDetectionReturn {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoMirrorRef = useRef<HTMLDivElement>(null);
  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);
  const classifierRef = useRef<tf.LayersModel | null>(null);
  const countAudioRef = useRef<HTMLAudioElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const isDetectingRef = useRef(false);
  const isHoldingRef = useRef(false);
  const currentPoseRef = useRef(currentPose);
  const latestConfidenceRef = useRef(0);

  const [modelsReady, setModelsReady] = useState(false);
  const [personDetected, setPersonDetected] = useState(false);
  const [currentConfidence, setCurrentConfidence] = useState(0);

  useEffect(() => {
    currentPoseRef.current = currentPose;
  }, [currentPose]);

  const syncCanvasSize = useCallback(() => {
    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    if (!video?.videoWidth || !canvas) return;
    syncCanvasToVideo(canvas, video);
  }, []);

  const detectPose = useCallback(async () => {
    if (isDetectingRef.current) return;

    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    const detector = detectorRef.current;
    const classifier = classifierRef.current;

    if (
      !video ||
      video.readyState !== 4 ||
      !canvas ||
      !detector ||
      !classifier
    ) {
      return;
    }

    isDetectingRef.current = true;

    try {
      syncCanvasToVideo(canvas, video);
      const ctx = canvas.getContext("2d");
      if (!ctx || canvas.width <= 0 || canvas.height <= 0) return;

      const poses = await detector.estimatePoses(video, {
        flipHorizontal: false,
      });

      if (!poses.length || !poses[0]?.keypoints?.length) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setPersonDetected(false);
        setCurrentConfidence(0);
        latestConfidenceRef.current = 0;
        return;
      }

      setPersonDetected(true);
      const keypoints = poses[0].keypoints;
      const classifierInput = keypoints.map((kp) => [kp.x, kp.y]);
      const hiddenCount = countHiddenKeypoints(keypoints);

      let confidence = 0;
      try {
        confidence = await classifyPose(
          classifier,
          classifierInput,
          currentPoseRef.current
        );
      } catch (error) {
        console.error("Pose classification error:", error);
      }

      latestConfidenceRef.current = confidence;
      setCurrentConfidence(Math.round(confidence));

      const isCorrect = confidence > CONFIDENCE_CORRECT_THRESHOLD;
      const frameColor = resolveSkeletonColor(confidence, hiddenCount);

      if (isCorrect) {
        if (!isHoldingRef.current) {
          isHoldingRef.current = true;
          countAudioRef.current?.play().catch(() => {});
          onHoldStart();
        }
        onHoldTick();
      } else {
        if (isHoldingRef.current) {
          isHoldingRef.current = false;
          countAudioRef.current?.pause();
          if (countAudioRef.current) countAudioRef.current.currentTime = 0;
          onHoldEnd();
        }
      }

      drawSkeletonOverlay(ctx, keypoints, frameColor);
    } catch (error) {
      console.error("Pose detection error:", error);
    } finally {
      isDetectingRef.current = false;
    }
  }, [onHoldEnd, onHoldStart, onHoldTick]);

  useEffect(() => {
    let cancelled = false;

    async function initModels() {
      try {
        const [detector, classifier] = await Promise.all([
          createPoseDetector(),
          loadPoseClassifier(),
        ]);

        if (cancelled) {
          await disposePoseModels(detector, classifier);
          return;
        }

        detectorRef.current = detector;
        classifierRef.current = classifier;
        countAudioRef.current = new Audio(countAudioSrc);
        countAudioRef.current.loop = true;
        setModelsReady(true);
      } catch (error) {
        console.error("Error initializing models:", error);
      }
    }

    initModels();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!modelsReady) return;

    const loop = () => {
      void detectPose();
      animationFrameRef.current = requestAnimationFrame(loop);
    };

    animationFrameRef.current = requestAnimationFrame(loop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [detectPose, modelsReady]);

  useEffect(() => {
    const mirror = videoMirrorRef.current;
    if (!mirror || !modelsReady) return;

    const onResize = () => syncCanvasSize();
    const observer = new ResizeObserver(onResize);
    observer.observe(mirror);
    window.addEventListener("resize", onResize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [isMobile, modelsReady, syncCanvasSize]);

  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      countAudioRef.current?.pause();
      countAudioRef.current = null;
      void disposePoseModels(detectorRef.current, classifierRef.current);
    };
  }, []);

  const getLatestConfidence = useCallback(() => latestConfidenceRef.current, []);

  return {
    webcamRef,
    canvasRef,
    videoMirrorRef,
    modelsReady,
    personDetected,
    currentConfidence,
    getLatestConfidence,
    syncCanvasSize,
  };
}
