import type { Card } from '../db'

/**
 * Calculates a probability weight for a card.
 * Lower scores receive exponentially/linearly higher weights so they are selected more often.
 * A card with score 0 has weight 105.
 * A card with score 100 has weight 5.
 */
export function getCardWeight(score: number): number {
  const clampedScore = Math.max(0, Math.min(100, score))
  return (100 - clampedScore) + 5
}

/**
 * Selects the next card to study/evaluate using a weighted random distribution based on card scores.
 * Lower score = higher probability.
 * 
 * If previousCardId is supplied and there are at least 2 cards, it avoids immediately repeating
 * the same card consecutively.
 */
export function selectNextCard(cards: Card[], previousCardId?: number): Card | null {
  if (!cards || cards.length === 0) return null
  if (cards.length === 1) return cards[0]

  // Filter out previous card if we have alternatives
  let candidatePool = cards
  if (previousCardId !== undefined) {
    const withoutPrevious = cards.filter(c => c.id !== previousCardId)
    if (withoutPrevious.length > 0) {
      candidatePool = withoutPrevious
    }
  }

  // Calculate total weight
  const weights = candidatePool.map(c => getCardWeight(c.score))
  const totalWeight = weights.reduce((acc, w) => acc + w, 0)

  // Pick random point in total weight range
  const randomPoint = Math.random() * totalWeight
  let cumulativeWeight = 0

  for (let i = 0; i < candidatePool.length; i++) {
    cumulativeWeight += weights[i]
    if (randomPoint <= cumulativeWeight) {
      return candidatePool[i]
    }
  }

  return candidatePool[candidatePool.length - 1]
}
