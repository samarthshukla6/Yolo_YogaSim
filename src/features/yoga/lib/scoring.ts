export function predictPerformanceTier(score: number): string {
  if (score >= 9) return "140-160 (Genius)";
  if (score >= 8) return "120-140 (Highly Intelligent)";
  if (score >= 7) return "110-120 (Above Average)";
  if (score >= 6) return "90-110 (Average)";
  if (score >= 5) return "80-90 (Below Average)";
  return "70-80 (Low)";
}

export function calculateTrainingScore(confidenceValues: number[]): {
  score: string;
  averageConfidence: number;
  sampleCount: number;
} {
  if (confidenceValues.length === 0) {
    return { score: "0", averageConfidence: 0, sampleCount: 0 };
  }

  const total = confidenceValues.reduce((sum, value) => sum + value, 0);
  const averageConfidence = total / confidenceValues.length;
  const score = ((averageConfidence / 100) * 10).toFixed(2);

  return {
    score,
    averageConfidence,
    sampleCount: confidenceValues.length,
  };
}
