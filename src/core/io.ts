import type { Card, Deck, TestType } from '../db'
import { normalizeTrueFalseAnswer } from './evaluator'
import { normalizeText } from './normalizer'

export interface ExportData {
  version: number
  exportedAt: string
  decks: Array<{
    name: string
    description?: string
    cards: Array<{
      front: string
      back: string
      score?: number
      customTestType?: TestType
      options?: string[]
    }>
  }>
}

export interface ParsedCardItem {
  front: string
  back: string
  score?: number
  customTestType?: TestType
  options?: string[]
}

const TEST_TYPE_ALIASES: Record<string, TestType> = {
  auto: 'auto',
  automatico: 'auto',
  multiple_choice: 'multiple_choice',
  opcion_multiple: 'multiple_choice',
  multiple: 'multiple_choice',
  mc: 'multiple_choice',
  text: 'text',
  texto: 'text',
  escribir: 'text',
  cloze: 'cloze',
  completar: 'cloze',
  completar_espacios: 'cloze',
  true_false: 'true_false',
  falso_verdadero: 'true_false',
  verdadero_falso: 'true_false',
  vf: 'true_false',
  fv: 'true_false',
  tf: 'true_false',
  boolean: 'true_false',
  booleano: 'true_false'
}

export function isRecognizedTestType(raw?: string): boolean {
  if (!raw) return false
  const norm = normalizeText(raw).replace(/[\s-]+/g, '_')
  return norm in TEST_TYPE_ALIASES
}

export function normalizeTestType(raw?: string): TestType {
  if (!raw) return 'auto'
  const norm = normalizeText(raw).replace(/[\s-]+/g, '_')
  return TEST_TYPE_ALIASES[norm] ?? 'auto'
}

function parseOptionsValue(raw?: string | string[]): string[] | undefined {
  if (!raw) return undefined
  if (Array.isArray(raw)) {
    const cleaned = raw.map(s => String(s ?? '').trim()).filter(Boolean)
    return cleaned.length > 0 ? cleaned : undefined
  }
  const str = String(raw).trim()
  if (!str) return undefined
  const cleaned = str.split('|').map(s => s.trim()).filter(Boolean)
  return cleaned.length > 0 ? cleaned : undefined
}

/**
 * Parses CSV/TSV content into cards.
 * Automatically detects delimiter (comma, semicolon, tab).
 * Supports columns: Frente, Reverso, [Puntuacion], [Tipo], [Opciones (separated by |)].
 */
export function parseCSV(content: string): ParsedCardItem[] {
  const lines = content
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.length > 0)

  if (lines.length === 0) return []

  // Detect delimiter from first non-empty line
  const firstLine = lines[0]
  let delimiter = ','
  if (firstLine.includes('\t')) {
    delimiter = '\t'
  } else if ((firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length) {
    delimiter = ';'
  }

  const parseLine = (line: string): string[] => {
    const result: string[] = []
    let cur = ''
    let inQuotes = false

    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (char === delimiter && !inQuotes) {
        result.push(cur.trim())
        cur = ''
      } else {
        cur += char
      }
    }
    result.push(cur.trim())
    return result
  }

  const parsedRows = lines.map(parseLine)
  if (parsedRows.length === 0) return []

  // Check if first line is a header
  const firstRow = parsedRows[0].map(s => normalizeText(s))
  const hasHeader =
    firstRow.some(col => col.includes('frente') || col.includes('pregunta') || col.includes('front') || col.includes('concepto')) &&
    firstRow.some(col => col.includes('reverso') || col.includes('respuesta') || col.includes('back') || col.includes('definicion'))

  let frontIdx = 0
  let backIdx = 1
  let scoreIdx = -1
  let typeIdx = -1
  let optionsIdx = -1

  if (hasHeader) {
    firstRow.forEach((col, idx) => {
      if (col.includes('frente') || col.includes('pregunta') || col.includes('front') || col.includes('concepto')) {
        frontIdx = idx
      } else if (col.includes('reverso') || col.includes('respuesta') || col.includes('back') || col.includes('definicion')) {
        backIdx = idx
      } else if (col.includes('puntuacion') || col.includes('puntaje') || col.includes('score')) {
        scoreIdx = idx
      } else if (col.includes('tipo') || col.includes('type') || col.includes('evaluacion')) {
        typeIdx = idx
      } else if (col.includes('opcion') || col.includes('option')) {
        optionsIdx = idx
      }
    })
  }

  const dataRows = hasHeader ? parsedRows.slice(1) : parsedRows
  const results: ParsedCardItem[] = []

  for (const row of dataRows) {
    if (row.length >= 2) {
      const front = (row[frontIdx] ?? '').trim()
      let back = (row[backIdx] ?? '').trim()
      if (!front || !back) continue

      let score = 0
      let customTestType: TestType = 'auto'
      let options: string[] | undefined

      if (hasHeader) {
        if (scoreIdx >= 0 && row[scoreIdx] !== undefined) {
          const parsedScore = parseInt(row[scoreIdx], 10)
          if (!isNaN(parsedScore)) {
            score = Math.max(0, Math.min(100, parsedScore))
          }
        }
        if (typeIdx >= 0 && row[typeIdx]) {
          customTestType = normalizeTestType(row[typeIdx])
        }
        if (optionsIdx >= 0 && row[optionsIdx]) {
          options = parseOptionsValue(row[optionsIdx])
        }
      } else {
        // Positional fallback: Front, Back, [Score | Type], [Type | Options], [Options]
        if (row.length >= 3 && row[2] !== '') {
          const col2 = row[2].trim()
          const parsedScore = parseInt(col2, 10)
          if (!isNaN(parsedScore) && /^\d+$/.test(col2)) {
            score = Math.max(0, Math.min(100, parsedScore))
            if (row.length >= 4 && row[3]) {
              customTestType = normalizeTestType(row[3])
            }
            if (row.length >= 5 && row[4]) {
              options = parseOptionsValue(row[4])
            }
          } else if (isRecognizedTestType(col2)) {
            customTestType = normalizeTestType(col2)
            if (row.length >= 4 && row[3]) {
              options = parseOptionsValue(row[3])
            }
          }
        }
      }

      if (customTestType === 'true_false') {
        back = normalizeTrueFalseAnswer(back)
      }

      const item: ParsedCardItem = { front, back, score, customTestType }
      if (options && options.length > 0) {
        item.options = options
      }
      results.push(item)
    }
  }

  return results
}

/**
 * Formats a deck's cards as CSV string.
 */
export function exportDeckToCSV(cards: Card[]): string {
  const header = 'Frente,Reverso,Puntuacion,Tipo,Opciones'
  const escapeCol = (val: string | number): string => {
    const str = String(val ?? '')
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  const rows = cards.map(c => [
    escapeCol(c.front),
    escapeCol(c.back),
    escapeCol(c.score),
    escapeCol(c.customTestType || 'auto'),
    escapeCol((c.options || []).join('|'))
  ].join(','))

  return [header, ...rows].join('\n')
}

/**
 * Prepares JSON export payload containing decks and their cards.
 */
export function exportToJSON(decksWithCards: Array<{ deck: Deck; cards: Card[] }>): string {
  const payload: ExportData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    decks: decksWithCards.map(({ deck, cards }) => ({
      name: deck.name,
      description: deck.description,
      cards: cards.map(c => {
        const exportedCard: ExportData['decks'][number]['cards'][number] = {
          front: c.front,
          back: c.back,
          score: c.score,
          customTestType: c.customTestType || 'auto'
        }
        if (c.options && c.options.length > 0) {
          exportedCard.options = [...c.options]
        }
        return exportedCard
      })
    }))
  }

  return JSON.stringify(payload, null, 2)
}

function normalizeImportedJsonCard(item: any): ExportData['decks'][number]['cards'][number] | null {
  if (!item || typeof item.front !== 'string' || typeof item.back !== 'string') return null
  const front = item.front.trim()
  let back = item.back.trim()
  if (!front || !back) return null

  const customTestType = normalizeTestType(item.customTestType ?? item.testType ?? item.type)
  if (customTestType === 'true_false') {
    back = normalizeTrueFalseAnswer(back)
  }

  const score = typeof item.score === 'number' && !isNaN(item.score)
    ? Math.max(0, Math.min(100, Math.round(item.score)))
    : 0

  const options = parseOptionsValue(item.options)

  const card: ExportData['decks'][number]['cards'][number] = {
    front,
    back,
    score,
    customTestType
  }
  if (options && options.length > 0) {
    card.options = options
  }
  return card
}

/**
 * Parses and validates JSON import data.
 */
export function parseJSON(jsonStr: string): ExportData {
  const parsed = JSON.parse(jsonStr)

  // Handle standard ExportData structure
  if (parsed && Array.isArray(parsed.decks)) {
    return {
      version: parsed.version ?? 1,
      exportedAt: parsed.exportedAt ?? new Date().toISOString(),
      decks: parsed.decks.map((d: any) => ({
        name: String(d.name || 'Mazo Importado'),
        description: d.description ? String(d.description) : undefined,
        cards: Array.isArray(d.cards)
          ? d.cards
              .map(normalizeImportedJsonCard)
              .filter((c: any): c is ExportData['decks'][number]['cards'][number] => c !== null)
          : []
      }))
    }
  }

  // Handle simple array of cards
  if (Array.isArray(parsed)) {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      decks: [
        {
          name: 'Mazo Importado',
          description: 'Mazo creado desde importación JSON',
          cards: parsed
            .map(normalizeImportedJsonCard)
            .filter((c: any): c is ExportData['decks'][number]['cards'][number] => c !== null)
        }
      ]
    }
  }

  throw new Error('Formato JSON no reconocido. Se esperaba una colección de mazos o un listado de tarjetas.')
}

/**
 * Converts parsed/reactive card items into plain, structuredClone-safe Card records
 * so Vue reactive Proxies (e.g. on `options`) do not cause DataCloneError in IndexedDB.
 */
export function toPlainCardRecords(
  items: ParsedCardItem[],
  deckId: number,
  createdAt = Date.now()
): Omit<Card, 'id'>[] {
  return items.map((item, idx) => {
    const rawOptions = Array.isArray(item.options)
      ? item.options.map(opt => String(opt ?? '').trim()).filter(Boolean)
      : []

    return {
      deckId: Number(deckId),
      front: String(item.front ?? '').trim(),
      back: String(item.back ?? '').trim(),
      score: Math.max(0, Math.min(100, Math.round(Number(item.score) || 0))),
      customTestType: item.customTestType || 'auto',
      options: rawOptions.length > 0 ? rawOptions : undefined,
      createdAt: createdAt + idx,
      timesReviewed: 0,
      timesCorrect: 0
    }
  })
}

/**
 * Triggers a client-side file download.
 */
export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
