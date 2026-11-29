import { describe, it, expect } from 'vitest'
import { determineTestType, buildEvaluationQuestion, buildClozeQuestion } from '../evaluator'
import type { Card } from '../../db'

describe('evaluator', () => {
  const pool: Card[] = [
    { id: 1, deckId: 1, front: 'Q1', back: 'GET', score: 0, createdAt: 0, timesReviewed: 0, timesCorrect: 0 },
    { id: 2, deckId: 1, front: 'Q2', back: 'POST', score: 0, createdAt: 0, timesReviewed: 0, timesCorrect: 0 },
    { id: 3, deckId: 1, front: 'Q3', back: 'PUT', score: 0, createdAt: 0, timesReviewed: 0, timesCorrect: 0 },
    { id: 4, deckId: 1, front: 'Q4', back: 'DELETE', score: 0, createdAt: 0, timesReviewed: 0, timesCorrect: 0 }
  ]

  it('selects multiple_choice for short answers when enough distractors exist', () => {
    const card = pool[0] // 'GET'
    const type = determineTestType(card, pool)
    expect(type).toBe('multiple_choice')

    const question = buildEvaluationQuestion(card, pool)
    expect(question.type).toBe('multiple_choice')
    if (question.type === 'multiple_choice') {
      expect(question.options).toContain('GET')
      expect(question.options.length).toBe(4)
    }
  })

  it('selects cloze for long detailed answers', () => {
    const longCard: Card = {
      id: 5,
      deckId: 1,
      front: '¿Qué es Vue?',
      back: 'Un framework progresivo de JavaScript para construir interfaces de usuario interactivas en la web moderna.',
      score: 0,
      createdAt: 0,
      timesReviewed: 0,
      timesCorrect: 0
    }

    const type = determineTestType(longCard, pool)
    expect(type).toBe('cloze')

    const cloze = buildClozeQuestion(longCard.back)
    expect(cloze.blanks.length).toBeGreaterThan(0)
    expect(cloze.maskedText).toContain('[_____')
  })

  it('respects manually defined customTestType', () => {
    const customCard: Card = {
      id: 6,
      deckId: 1,
      front: 'Pregunta',
      back: 'Respuesta media',
      score: 0,
      customTestType: 'text',
      createdAt: 0,
      timesReviewed: 0,
      timesCorrect: 0
    }

    const type = determineTestType(customCard, pool)
    expect(type).toBe('text')
  })
})
