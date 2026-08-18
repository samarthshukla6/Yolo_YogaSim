import { useCallback, useState } from "react";
import { poseInstructions } from "@/data/pose-instructions";
import type { PoseName } from "@/features/yoga/types";

export function usePoseSpeech(currentPose: PoseName) {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const stopSpeech = useCallback(() => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  const speakInstructions = useCallback(() => {
    const steps = poseInstructions[currentPose]?.filter(
      (step) => !step.startsWith("Source")
    );
    if (!steps?.length) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(steps.join(". "));
    utterance.lang = "en-US";
    utterance.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
  }, [currentPose]);

  return { isSpeaking, speakInstructions, stopSpeech };
}
