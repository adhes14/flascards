import { describe, it, expect } from 'vitest'
import { getCardWeight, selectNextCard } from '../scheduler'
import type { Card } from '../../db'

describe('scheduler & prioritization', () => {
  it('assigns higher weight to lower scoring cards', () => {
    const weightLow = getCardWeight(0)
    const weightMid = getCardWeight(50)
    const weightHigh = getCardWeight(100)

    expect(weightLow).toBeGreaterThan(weightMid)
    expect(weightMid).toBeGreaterThan(weightHigh)
    expect(weightLow).toBe(105)
    expect(weightHigh).toBe(5)
  })

  it('avoids repeating the previous card when alternatives exist', () => {
    const cards: Card[] = [
      { id: 1, deckId: 1, front: 'A', back: 'A', score: 0, createdAt: 0, timesReviewed: 0, timesCorrect: 0 },
      { id: 2, deckId: 1, front: 'B', back: 'B', score: 50, createdAt: 0, timesReviewed: 0, timesCorrect: 0 }
    ]

    // If previous was 1, next must be 2
    for (let i = 0; i < 20; i++) {
      const next = selectNextCard(cards, 1)
      expect(next?.id).toBe(2)
    }
  })

  it('selects low-score card with much higher frequency over many draws', () => {
    const lowCard: Card = { id: 1, deckId: 1, front: 'Low', back: 'Low', score: 0, createdAt: 0, timesReviewed: 0, timesCorrect: 0 }
    const highCard: Card = { id: 2, deckId: 1, front: 'High', back: 'High', score: 100, createdAt: 0, timesReviewed: 0, timesCorrect: 0 }
    const cards = [lowCard, highCard]

    let lowCount = 0
    let highCount = 0
    const iterations = 1000

    for (let i = 0; i < iterations; i++) {
      const picked = selectNextCard(cards)
      if (picked?.id === 1) lowCount++
      else highCount++
    }

    // Weight ratio is 105 to 5 (about 21:1)
    expect(lowCount).toBeGreaterThan(highCount * 5)
  })
})
