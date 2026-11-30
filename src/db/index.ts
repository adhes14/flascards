import Dexie, { type Table } from 'dexie'

export interface Deck {
  id?: number
  name: string
  description?: string
  createdAt: number
  updatedAt: number
}

export type TestType = 'auto' | 'multiple_choice' | 'text' | 'cloze' | 'true_false'

export interface Card {
  id?: number
  deckId: number
  front: string
  back: string
  score: number // 0 to 100
  customTestType?: TestType
  options?: string[] // Explicit options for multiple_choice
  createdAt: number
  lastReviewedAt?: number
  timesReviewed: number
  timesCorrect: number
}

export interface MarkdownDocument {
  id?: number
  title: string
  filename: string
  content: string
  createdAt: number
  updatedAt: number
}

export class FlashcardsDB extends Dexie {
  decks!: Table<Deck, number>
  cards!: Table<Card, number>
  documents!: Table<MarkdownDocument, number>

  constructor() {
    super('FlashcardsDatabase')
    this.version(1).stores({
      decks: '++id, name, createdAt, updatedAt',
      cards: '++id, deckId, score, createdAt, lastReviewedAt'
    })
    this.version(2).stores({
      decks: '++id, name, createdAt, updatedAt',
      cards: '++id, deckId, score, createdAt, lastReviewedAt',
      documents: '++id, title, createdAt, updatedAt'
    })
  }
}

export const db = new FlashcardsDB()

/**
 * Seed initial sample deck if database is empty so the user can immediately try out the app.
 */
export async function seedSampleDataIfNeeded(): Promise<void> {
  const deckCount = await db.decks.count()
  if (deckCount > 0) return

  const sampleDeckId = await db.decks.add({
    name: 'Conceptos de Programación Web',
    description: 'Tarjetas de demostración para probar el modo estudio y el modo evaluación.',
    createdAt: Date.now(),
    updatedAt: Date.now()
  })

  const sampleCards: Omit<Card, 'id'>[] = [
    {
      deckId: sampleDeckId,
      front: '¿Qué es una Progressive Web App (PWA)?',
      back: 'Una aplicación web construida con tecnologías web que ofrece experiencias similares a aplicaciones nativas, funcionando sin conexión.',
      score: 0,
      customTestType: 'auto',
      createdAt: Date.now(),
      timesReviewed: 0,
      timesCorrect: 0
    },
    {
      deckId: sampleDeckId,
      front: '¿Qué método de HTTP se utiliza comúnmente para solicitar datos de un servidor sin modificarlo?',
      back: 'GET',
      score: 0,
      customTestType: 'auto',
      createdAt: Date.now(),
      timesReviewed: 0,
      timesCorrect: 0
    },
    {
      deckId: sampleDeckId,
      front: '¿Cuál es el lenguaje estándar utilizado para definir la estructura de las páginas web?',
      back: 'HTML',
      score: 0,
      customTestType: 'auto',
      createdAt: Date.now(),
      timesReviewed: 0,
      timesCorrect: 0
    },
    {
      deckId: sampleDeckId,
      front: '¿Cuál es la tecnología de almacenamiento clave-valor nativa del navegador para grandes volúmenes de datos?',
      back: 'IndexedDB',
      score: 0,
      customTestType: 'auto',
      createdAt: Date.now(),
      timesReviewed: 0,
      timesCorrect: 0
    },
    {
      deckId: sampleDeckId,
      front: 'Explica el concepto de Reactividad en Vue 3',
      back: 'Un sistema que detecta automáticamente los cambios en el estado de la aplicación mediante proxies de JavaScript y actualiza el DOM de forma eficiente.',
      score: 0,
      customTestType: 'auto',
      createdAt: Date.now(),
      timesReviewed: 0,
      timesCorrect: 0
    }
  ]

  await db.cards.bulkAdd(sampleCards)
}
