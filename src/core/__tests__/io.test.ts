import { describe, it, expect } from 'vitest'
import { ref } from 'vue'
import { parseCSV, exportDeckToCSV, parseJSON, exportToJSON, toPlainCardRecords } from '../io'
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

  it('parses CSV with Tipo and Opciones columns (with and without Puntuacion)', () => {
    const csv = [
      'Frente,Reverso,Puntuacion,Tipo,Opciones',
      '¿Protocolo seguro?,HTTPS,10,multiple_choice,HTTP|HTTPS|FTP|SSH',
      '¿HTML es un lenguaje de programación?,false,0,true_false,',
      'Define DOM,Document Object Model,20,texto,'
    ].join('\n')

    const parsed = parseCSV(csv)
    expect(parsed.length).toBe(3)

    expect(parsed[0].customTestType).toBe('multiple_choice')
    expect(parsed[0].options).toEqual(['HTTP', 'HTTPS', 'FTP', 'SSH'])

    expect(parsed[1].customTestType).toBe('true_false')
    expect(parsed[1].back).toBe('Falso')

    expect(parsed[2].customTestType).toBe('text')
  })

  it('parses CSV without score column when header specifies Tipo and Opciones', () => {
    const csv = [
      'Pregunta;Respuesta;Tipo;Opciones',
      '¿Capital de Japón?;Tokio;opcion_multiple;Seúl|Tokio|Pekín'
    ].join('\n')

    const parsed = parseCSV(csv)
    expect(parsed.length).toBe(1)
    expect(parsed[0].customTestType).toBe('multiple_choice')
    expect(parsed[0].options).toEqual(['Seúl', 'Tokio', 'Pekín'])
  })

  it('exports and re-imports CSV preserving Tipo and Opciones symmetrically', () => {
    const cards: Card[] = [
      {
        id: 1,
        deckId: 1,
        front: '¿Puerto HTTP?',
        back: '80',
        score: 40,
        customTestType: 'multiple_choice',
        options: ['80', '443', '22'],
        createdAt: 0,
        timesReviewed: 0,
        timesCorrect: 0
      },
      {
        id: 2,
        deckId: 1,
        front: '¿Vue 3 usa Proxies?',
        back: 'Verdadero',
        score: 80,
        customTestType: 'true_false',
        createdAt: 0,
        timesReviewed: 0,
        timesCorrect: 0
      }
    ]

    const csv = exportDeckToCSV(cards)
    expect(csv).toContain('Frente,Reverso,Puntuacion,Tipo,Opciones')

    const reparsed = parseCSV(csv)
    expect(reparsed.length).toBe(2)
    expect(reparsed[0].customTestType).toBe('multiple_choice')
    expect(reparsed[0].options).toEqual(['80', '443', '22'])
    expect(reparsed[1].customTestType).toBe('true_false')
    expect(reparsed[1].back).toBe('Verdadero')
  })

  it('preserves customTestType and options in JSON export and import', () => {
    const deck: Deck = { id: 1, name: 'Redes', createdAt: 0, updatedAt: 0 }
    const cards: Card[] = [
      {
        id: 1,
        deckId: 1,
        front: '¿Capa TCP?',
        back: 'Transporte',
        score: 30,
        customTestType: 'multiple_choice',
        options: ['Red', 'Transporte', 'Aplicación'],
        createdAt: 0,
        timesReviewed: 0,
        timesCorrect: 0
      }
    ]

    const json = exportToJSON([{ deck, cards }])
    const parsed = parseJSON(json)

    expect(parsed.decks[0].cards[0].customTestType).toBe('multiple_choice')
    expect(parsed.decks[0].cards[0].options).toEqual(['Red', 'Transporte', 'Aplicación'])
  })

  it('produces structuredClone-safe plain records from Vue reactive Proxy items', () => {
    const csv = [
      '¿Qué prueba confirma PPD?,> 5 mm,0,multiple_choice,< 5 mm|> 5 mm|>= 10 mm|>= 15 mm',
      'La vacuna BCG se aplica al nacer.,Falso,0,true_false,',
      'Agente etiológico de TB?,Mycobacterium tuberculosis,0,auto,'
    ].join('\n')

    const reactivePreviewCards = ref(parseCSV(csv))
    const records = toPlainCardRecords(reactivePreviewCards.value, 7, 1700000000000)

    expect(records).toHaveLength(3)
    expect(records[0].options).toEqual(['< 5 mm', '> 5 mm', '>= 10 mm', '>= 15 mm'])
    expect(records[1].options).toBeUndefined()
    expect(() => structuredClone(records)).not.toThrow()
    expect(structuredClone(records)).toEqual(records)
  })
})
