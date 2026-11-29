import { describe, it, expect } from 'vitest'
import { parseCSV, exportDeckToCSV, parseJSON, exportToJSON } from '../io'
import type { Card, Deck } from '../../db'

describe('I/O import and export', () => {
  it('parses CSV with comma and semicolon delimiters', () => {
    const csvComma = `Frente,Reverso\n¿Que es HTML?,Lenguaje de marcado\n¿Que es CSS?,Hojas de estilo`
    const parsedComma = parseCSV(csvComma)
    expect(parsedComma.length).toBe(2)
    expect(parsedComma[0].front).toBe('¿Que es HTML?')
    expect(parsedComma[0].back).toBe('Lenguaje de marcado')

    const csvSemicolon = `Pregunta;Respuesta;Puntuacion\nCPU;Unidad Central de Procesamiento;25\nRAM;Memoria de Acceso Aleatorio;50`
    const parsedSemi = parseCSV(csvSemicolon)
    expect(parsedSemi.length).toBe(2)
    expect(parsedSemi[0].front).toBe('CPU')
    expect(parsedSemi[0].score).toBe(25)
  })

  it('exports cards to valid CSV format', () => {
    const cards: Card[] = [
      { id: 1, deckId: 1, front: 'Pregunta 1', back: 'Respuesta con, comas', score: 10, createdAt: 0, timesReviewed: 0, timesCorrect: 0 }
    ]
    const exported = exportDeckToCSV(cards)
    expect(exported).toContain('Frente,Reverso,Puntuacion')
    expect(exported).toContain('"Respuesta con, comas"')
  })

  it('exports and parses JSON accurately', () => {
    const deck: Deck = { id: 1, name: 'Web Dev', description: 'Test Deck', createdAt: 0, updatedAt: 0 }
    const cards: Card[] = [
      { id: 1, deckId: 1, front: 'JS', back: 'JavaScript', score: 15, createdAt: 0, timesReviewed: 0, timesCorrect: 0 }
    ]

    const json = exportToJSON([{ deck, cards }])
    const parsed = parseJSON(json)

    expect(parsed.decks.length).toBe(1)
    expect(parsed.decks[0].name).toBe('Web Dev')
    expect(parsed.decks[0].cards[0].front).toBe('JS')
    expect(parsed.decks[0].cards[0].score).toBe(15)
  })
})
