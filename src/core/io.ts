import type { Card, Deck } from '../db'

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
      customTestType?: 'auto' | 'multiple_choice' | 'text' | 'cloze'
    }>
  }>
}

export interface ParsedCardItem {
  front: string
  back: string
  score?: number
  customTestType?: 'auto' | 'multiple_choice' | 'text' | 'cloze'
}

/**
 * Parses CSV/TSV content into cards.
 * Automatically detects delimiter (comma, semicolon, tab).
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
  const firstRow = parsedRows[0].map(s => s.toLowerCase())
  const hasHeader =
    firstRow.some(col => col.includes('frente') || col.includes('pregunta') || col.includes('front') || col.includes('concepto')) &&
    firstRow.some(col => col.includes('reverso') || col.includes('respuesta') || col.includes('back') || col.includes('definicion'))

  const dataRows = hasHeader ? parsedRows.slice(1) : parsedRows
  const results: ParsedCardItem[] = []

  for (const row of dataRows) {
    if (row.length >= 2) {
      const front = row[0].trim()
      const back = row[1].trim()
      if (front && back) {
        let score = 0
        if (row.length >= 3) {
          const parsedScore = parseInt(row[2], 10)
          if (!isNaN(parsedScore)) {
            score = Math.max(0, Math.min(100, parsedScore))
          }
        }
        results.push({ front, back, score, customTestType: 'auto' })
      }
    }
  }

  return results
}

/**
 * Formats a deck's cards as CSV string.
 */
export function exportDeckToCSV(cards: Card[]): string {
  const header = 'Frente,Reverso,Puntuacion'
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
    escapeCol(c.score)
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
      cards: cards.map(c => ({
        front: c.front,
        back: c.back,
        score: c.score,
        customTestType: c.customTestType || 'auto'
      }))
    }))
  }

  return JSON.stringify(payload, null, 2)
}

/**
 * Parses and validates JSON import data.
 */
export function parseJSON(jsonStr: string): ExportData {
  const parsed = JSON.parse(jsonStr)

  // Handle standard ExportData structure
  if (parsed && Array.isArray(parsed.decks)) {
    return parsed as ExportData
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
          cards: parsed.filter(item => item && item.front && item.back)
        }
      ]
    }
  }

  throw new Error('Formato JSON no reconocido. Se esperaba una colección de mazos o un listado de tarjetas.')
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
