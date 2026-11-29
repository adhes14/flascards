/**
 * Normalizes text for comparison by:
 * 1. Trimming and lowercasing
 * 2. Removing diacritics / accents (e.g. 'á' -> 'a', 'ñ' is preserved or handled carefully)
 * 3. Stripping extraneous surrounding punctuation
 * 4. Collapsing consecutive whitespaces
 */
export function normalizeText(text: string): string {
  if (!text) return ''

  return text
    .toLowerCase()
    // Normalize diacritics (strip accents from vowels)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Replace multiple spaces/newlines with a single space
    .replace(/\s+/g, ' ')
    // Trim leading/trailing whitespace and punctuation like quotes, periods, question marks
    .replace(/^[¿?¡!"'«»“”()[\]{}.:;,\s]+|[¿?¡!"'«»“”()[\]{}.:;,\s]+$/g, '')
    .trim()
}

/**
 * Compares user input with expected text after normalization.
 */
export function checkAnswer(userInput: string, expected: string): boolean {
  const normUser = normalizeText(userInput)
  const normExpected = normalizeText(expected)

  if (!normExpected) return false
  return normUser === normExpected
}
