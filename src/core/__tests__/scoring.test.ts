import { describe, it, expect } from 'vitest'
import { calculateNewScore } from '../scoring'

describe('scoring algorithm', () => {
  it('increases score by 5 when correct', () => {
    expect(calculateNewScore(0, true)).toBe(5)
    expect(calculateNewScore(25, true)).toBe(30)
    expect(calculateNewScore(95, true)).toBe(100)
  })

  it('clamps maximum score at 100', () => {
    expect(calculateNewScore(98, true)).toBe(100)
    expect(calculateNewScore(100, true)).toBe(100)
  })

  it('decreases score by 3 when incorrect', () => {
    expect(calculateNewScore(10, false)).toBe(7)
    expect(calculateNewScore(3, false)).toBe(0)
  })

  it('clamps minimum score at 0', () => {
    expect(calculateNewScore(2, false)).toBe(0)
    expect(calculateNewScore(0, false)).toBe(0)
  })
})
