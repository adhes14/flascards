/**
 * Calculates the new score for a flashcard based on evaluation result.
 * 
 * Rules:
 * - Minimum score: 0
 * - Maximum score: 100
 * - Correct answer: +5 points
 * - Incorrect answer: -3 points
 */
export function calculateNewScore(currentScore: number, isCorrect: boolean): number {
  if (isCorrect) {
    return Math.min(100, currentScore + 5)
  } else {
    return Math.max(0, currentScore - 3)
  }
}
