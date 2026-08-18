import { useCallback, useEffect, useState } from "react";

export function usePoseHoldTimer(currentPose: string) {
  const [startingTime, setStartingTime] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [poseTime, setPoseTime] = useState(0);
  const [bestPerform, setBestPerform] = useState(0);
  const [isHolding, setIsHolding] = useState(false);

  const onHoldStart = useCallback(() => {
    setIsHolding(true);
    setStartingTime(Date.now());
  }, []);

  const onHoldTick = useCallback(() => {
    setCurrentTime(Date.now());
  }, []);

  const onHoldEnd = useCallback(() => {
    setIsHolding(false);
  }, []);

  useEffect(() => {
    if (!isHolding) return;
    const elapsed = (currentTime - startingTime) / 1000;
    setPoseTime(elapsed);
    setBestPerform((prev) => Math.max(prev, elapsed));
  }, [currentTime, isHolding, startingTime]);

  useEffect(() => {
    setCurrentTime(0);
    setPoseTime(0);
    setBestPerform(0);
    setIsHolding(false);
  }, [currentPose]);

  return { poseTime, bestPerform, onHoldStart, onHoldTick, onHoldEnd };
}
