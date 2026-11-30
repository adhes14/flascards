import type { Card } from '../db'
import { normalizeText } from './normalizer'

export type ResolvedTestType = 'multiple_choice' | 'text' | 'cloze' | 'true_false'

export interface MultipleChoicePayload {
  type: 'multiple_choice'
  options: string[]
  correctAnswer: string
}

export interface TextPayload {
  type: 'text'
  expectedAnswer: string
}

export interface ClozePayload {
  type: 'cloze'
  originalAnswer: string
  maskedText: string
  blanks: Array<{
    id: number
    expectedWord: string
  }>
}

export interface TrueFalsePayload {
  type: 'true_false'
  correctAnswer: 'Verdadero' | 'Falso'
}

export type EvaluationQuestion =
  | MultipleChoicePayload
  | TextPayload
  | ClozePayload
  | TrueFalsePayload

/**
 * Normalizes a true/false answer string to canonical 'Verdadero' or 'Falso'.
 */
export function normalizeTrueFalseAnswer(value: string): 'Verdadero' | 'Falso' {
  const norm = normalizeText(value)
  if (['verdadero', 'true', 'v', 'si', '1', 'yes', 't'].includes(norm)) {
    return 'Verdadero'
  }
  if (['falso', 'false', 'f', 'no', '0'].includes(norm)) {
    return 'Falso'
  }
  return norm.startsWith('v') || norm.startsWith('t') ? 'Verdadero' : 'Falso'
}

/**
 * Returns deduplicated custom options for a card, ensuring card.back is included.
 */
function buildExplicitMultipleChoiceOptions(card: Card): string[] {
  if (!card.options || card.options.length === 0) return []

  const correct = card.back.trim()
  const normCorrect = normalizeText(correct)
  const seen = new Set<string>()
  const result: string[] = []

  for (const rawOpt of card.options) {
    const trimmed = rawOpt.trim()
    if (!trimmed) continue
    const norm = normalizeText(trimmed)
    if (!seen.has(norm)) {
      seen.add(norm)
      result.push(trimmed)
    }
  }

  if (correct && !seen.has(normCorrect)) {
    result.push(correct)
  }

  return result
}

const SPANISH_STOP_WORDS = new Set([
  'de', 'la', 'el', 'en', 'y', 'a', 'los', 'del', 'se', 'las', 'por', 'un',
  'para', 'con', 'no', 'una', 'su', 'al', 'lo', 'como', 'mas', 'pero', 'sus',
  'le', 'ya', 'o', 'este', 'si', 'porque', 'esta', 'son', 'entre', 'cuando',
  'muy', 'sin', 'sobre', 'tambien', 'me', 'hasta', 'hay', 'donde', 'quien',
  'desde', 'todo', 'nos', 'durante', 'todos', 'uno', 'les', 'ni', 'contra',
  'otros', 'ese', 'eso', 'ante', 'ellos', 'e', 'esto', 'mi', 'antes', 'algunos',
  'que', 'es'
])

/**
 * Determines whether a test should be multiple_choice, text, cloze, or true_false.
 */
export function determineTestType(card: Card, pool: Card[]): ResolvedTestType {
  if (card.customTestType && card.customTestType !== 'auto') {
    if (card.customTestType === 'true_false') {
      return 'true_false'
    }
    if (card.customTestType === 'multiple_choice') {
      const explicitOptions = buildExplicitMultipleChoiceOptions(card)
      if (explicitOptions.length >= 2) {
        return 'multiple_choice'
      }
      const distinctOtherAnswers = getDistinctOtherAnswers(card, pool)
      if (distinctOtherAnswers.length >= 3) {
        return 'multiple_choice'
      }
      return 'text'
    }
    return card.customTestType
  }

  const answer = card.back.trim()
  const wordCount = answer.split(/\s+/).filter(Boolean).length
  const charCount = answer.length

  // Long answers -> Cloze
  if (wordCount >= 9 || charCount >= 55) {
    return 'cloze'
  }

  // Short answers -> Multiple Choice (if enough distractors exist)
  if (wordCount <= 4 && charCount <= 35) {
    const distractors = getDistinctOtherAnswers(card, pool)
    if (distractors.length >= 3) {
      return 'multiple_choice'
    }
  }

  // Default moderate length -> Full text write-in
  return 'text'
}

function getDistinctOtherAnswers(card: Card, pool: Card[]): string[] {
  const normCurrent = normalizeText(card.back)
  const set = new Set<string>()
  for (const other of pool) {
    if (other.id !== card.id) {
      const trimmed = other.back.trim()
      if (trimmed && normalizeText(trimmed) !== normCurrent) {
        set.add(trimmed)
      }
    }
  }
  return Array.from(set)
}

/**
 * Generates an evaluation question for a given card.
 */
export function buildEvaluationQuestion(card: Card, pool: Card[]): EvaluationQuestion {
  const testType = determineTestType(card, pool)

  if (testType === 'true_false') {
    return {
      type: 'true_false',
      correctAnswer: normalizeTrueFalseAnswer(card.back)
    }
  }

  if (testType === 'multiple_choice') {
    const explicitOptions = buildExplicitMultipleChoiceOptions(card)
    if (explicitOptions.length >= 2) {
      const shuffled = [...explicitOptions].sort(() => Math.random() - 0.5)
      return {
        type: 'multiple_choice',
        options: shuffled,
        correctAnswer: card.back.trim()
      }
    }

    const otherAnswers = getDistinctOtherAnswers(card, pool)
    // Shuffle distractors and pick 3
    const shuffledOthers = [...otherAnswers].sort(() => Math.random() - 0.5)
    const distractors = shuffledOthers.slice(0, 3)

    const allOptions = [...distractors, card.back.trim()].sort(() => Math.random() - 0.5)

    return {
      type: 'multiple_choice',
      options: allOptions,
      correctAnswer: card.back.trim()
    }
  }

  if (testType === 'cloze') {
    return buildClozeQuestion(card.back.trim())
  }

  return {
    type: 'text',
    expectedAnswer: card.back.trim()
  }
}

/**
 * Creates cloze test by masking significant keywords in the sentence.
 */
export function buildClozeQuestion(answerText: string): ClozePayload {
  const words = answerText.split(/(\s+|[.,;:?!()[\]"'])/)
  const candidates: number[] = []

  // Find word indices that are significant keywords (letters only, len >= 4, not stop words)
  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    const cleanWord = normalizeText(w)
    if (
      cleanWord.length >= 4 &&
      /^[a-zA-ZáéíóúñÁÉÍÓÚÑ]+$/.test(cleanWord) &&
      !SPANISH_STOP_WORDS.has(cleanWord)
    ) {
      candidates.push(i)
    }
  }

  // If no candidates found, fallback to masking any word of len >= 3
  if (candidates.length === 0) {
    for (let i = 0; i < words.length; i++) {
      const cleanWord = normalizeText(words[i])
      if (cleanWord.length >= 3 && /^[a-zA-ZáéíóúñÁÉÍÓÚÑ]+$/.test(cleanWord)) {
        candidates.push(i)
      }
    }
  }

  // Choose 1 to 2 words to mask (to keep cloze test manageable and engaging)
  const numToMask = Math.min(2, Math.max(1, Math.floor(candidates.length / 3)))
  const shuffledCandidates = [...candidates].sort(() => Math.random() - 0.5)
  const chosenIndices = new Set(shuffledCandidates.slice(0, numToMask))

  const blanks: Array<{ id: number; expectedWord: string }> = []
  let blankCounter = 0

  const maskedWords = words.map((chunk, index) => {
    if (chosenIndices.has(index)) {
      blankCounter++
      blanks.push({
        id: blankCounter,
        expectedWord: chunk
      })
      return `[_____ #${blankCounter}_____]`
    }
    return chunk
  })

  // If somehow nothing was masked, mask the last word
  if (blanks.length === 0 && words.length > 0) {
    const lastWordIdx = words.length - 1
    blanks.push({ id: 1, expectedWord: words[lastWordIdx] })
    maskedWords[lastWordIdx] = '[_____ #1_____]'
  }

  return {
    type: 'cloze',
    originalAnswer: answerText,
    maskedText: maskedWords.join(''),
    blanks
  }
}
