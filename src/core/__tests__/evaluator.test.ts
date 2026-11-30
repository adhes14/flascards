import { describe, it, expect } from 'vitest'
import {
  determineTestType,
  buildEvaluationQuestion,
  buildClozeQuestion,
  normalizeTrueFalseAnswer
} from '../evaluator'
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

  it('uses explicit multiple_choice options even when deck has only 1 card', () => {
    const singleCard: Card = {
      id: 10,
      deckId: 2,
      front: '¿Cuál es la capital de Francia?',
      back: 'París',
      score: 0,
      customTestType: 'multiple_choice',
      options: ['Madrid', 'Berlín', 'Roma'],
      createdAt: 0,
      timesReviewed: 0,
      timesCorrect: 0
    }

    const type = determineTestType(singleCard, [singleCard])
    expect(type).toBe('multiple_choice')

    const question = buildEvaluationQuestion(singleCard, [singleCard])
    expect(question.type).toBe('multiple_choice')
    if (question.type === 'multiple_choice') {
      expect(question.correctAnswer).toBe('París')
      expect(question.options).toContain('París')
      expect(question.options).toContain('Madrid')
      expect(question.options).toContain('Berlín')
      expect(question.options).toContain('Roma')
      expect(question.options.length).toBe(4)
    }
  })

  it('deduplicates explicit multiple_choice options when back is already included', () => {
    const card: Card = {
      id: 11,
      deckId: 2,
      front: '¿Qué puerto usa HTTPS?',
      back: '443',
      score: 0,
      customTestType: 'multiple_choice',
      options: ['80', '443', '22', '443'],
      createdAt: 0,
      timesReviewed: 0,
      timesCorrect: 0
    }

    const question = buildEvaluationQuestion(card, [card])
    expect(question.type).toBe('multiple_choice')
    if (question.type === 'multiple_choice') {
      expect(question.options.length).toBe(3)
      expect(question.options.filter(o => o === '443').length).toBe(1)
    }
  })

  it('handles true_false evaluation type and normalizes answers', () => {
    expect(normalizeTrueFalseAnswer('true')).toBe('Verdadero')
    expect(normalizeTrueFalseAnswer('V')).toBe('Verdadero')
    expect(normalizeTrueFalseAnswer('falso')).toBe('Falso')
    expect(normalizeTrueFalseAnswer('False')).toBe('Falso')

    const tfCard: Card = {
      id: 12,
      deckId: 2,
      front: 'JavaScript es un lenguaje compilado a binario nativo.',
      back: 'false',
      score: 0,
      customTestType: 'true_false',
      createdAt: 0,
      timesReviewed: 0,
      timesCorrect: 0
    }

    expect(determineTestType(tfCard, [tfCard])).toBe('true_false')
    const question = buildEvaluationQuestion(tfCard, [tfCard])
    expect(question).toEqual({
      type: 'true_false',
      correctAnswer: 'Falso'
    })
  })
})
