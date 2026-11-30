<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { db, seedSampleDataIfNeeded, type Deck, type Card, type TestType, type MarkdownDocument } from './db'
import type { ParsedCardItem } from './core/io'
import Navbar from './components/Navbar.vue'
import DeckList from './components/DeckList.vue'
import DeckDetail from './components/DeckDetail.vue'
import StudySession from './components/StudySession.vue'
import EvaluationSession from './components/EvaluationSession.vue'
import DocumentsView from './components/DocumentsView.vue'
import DeckEditorModal from './components/DeckEditorModal.vue'
import CardEditorModal from './components/CardEditorModal.vue'
import ImportExportModal from './components/ImportExportModal.vue'

// Main Navigation
type ViewState = 'decks' | 'deck-detail' | 'study' | 'eval' | 'documents'
const currentView = ref<ViewState>('decks')
const activeDeckId = ref<number | 'all' | null>(null)

// Data State
const decks = ref<Deck[]>([])
const cards = ref<Card[]>([])
const documents = ref<MarkdownDocument[]>([])
const isLoading = ref<boolean>(true)

// Modals State
const isDeckModalOpen = ref(false)
const editingDeck = ref<Deck | null>(null)

const isCardModalOpen = ref(false)
const editingCard = ref<Card | null>(null)
const cardDefaultDeckId = ref<number | undefined>(undefined)

const isImportExportModalOpen = ref(false)

async function refreshData() {
  decks.value = await db.decks.toArray()
  cards.value = await db.cards.toArray()
  documents.value = await db.documents.toArray()
}

onMounted(async () => {
  try {
    await seedSampleDataIfNeeded()
    await refreshData()
  } finally {
    isLoading.value = false
  }
})

// Active Deck & Active Cards Computeds
const activeDeck = computed(() => {
  if (typeof activeDeckId.value === 'number') {
    return decks.value.find(d => d.id === activeDeckId.value) || null
  }
  return null
})

const activeDeckName = computed(() => {
  if (activeDeckId.value === 'all') return 'Todas las tarjetas'
  return activeDeck.value?.name || ''
})

const activeSessionCards = computed(() => {
  if (activeDeckId.value === 'all') {
    return cards.value
  }
  if (typeof activeDeckId.value === 'number') {
    return cards.value.filter(c => c.deckId === activeDeckId.value)
  }
  return []
})

// Navigation Handlers
function navigateTo(view: ViewState) {
  currentView.value = view
}

function openDeckDetail(deckId: number) {
  activeDeckId.value = deckId
  currentView.value = 'deck-detail'
}

function startStudy(deckId: number | 'all') {
  activeDeckId.value = deckId
  currentView.value = 'study'
}

function startEval(deckId: number | 'all') {
  activeDeckId.value = deckId
  currentView.value = 'eval'
}

function exitSession() {
  if (activeDeckId.value === 'all') {
    currentView.value = 'decks'
  } else if (typeof activeDeckId.value === 'number') {
    currentView.value = 'deck-detail'
  } else {
    currentView.value = 'decks'
  }
}

// Deck CRUD
function openCreateDeckModal() {
  editingDeck.value = null
  isDeckModalOpen.value = true
}

function openEditDeckModal(deck: Deck) {
  editingDeck.value = deck
  isDeckModalOpen.value = true
}

async function handleSaveDeck(payload: { id?: number; name: string; description?: string }) {
  if (payload.id) {
    await db.decks.update(payload.id, {
      name: payload.name,
      description: payload.description,
      updatedAt: Date.now()
    })
  } else {
    await db.decks.add({
      name: payload.name,
      description: payload.description,
      createdAt: Date.now(),
      updatedAt: Date.now()
    })
  }
  await refreshData()
  isDeckModalOpen.value = false
}

async function handleDeleteDeck(deckId: number) {
  const confirmDelete = window.confirm('¿Estás seguro de eliminar este mazo y todas sus tarjetas?')
  if (!confirmDelete) return

  await db.transaction('rw', db.decks, db.cards, async () => {
    await db.cards.where('deckId').equals(deckId).delete()
    await db.decks.delete(deckId)
  })

  await refreshData()
  if (activeDeckId.value === deckId) {
    activeDeckId.value = null
    currentView.value = 'decks'
  }
}

// Card CRUD
function openCreateCardModal(deckId?: number) {
  editingCard.value = null
  cardDefaultDeckId.value = deckId || (typeof activeDeckId.value === 'number' ? activeDeckId.value : decks.value[0]?.id)
  isCardModalOpen.value = true
}

function openEditCardModal(card: Card) {
  editingCard.value = card
  cardDefaultDeckId.value = card.deckId
  isCardModalOpen.value = true
}

async function handleSaveCard(payload: {
  id?: number
  deckId: number
  front: string
  back: string
  score: number
  customTestType: TestType
  options?: string[]
}) {
  if (payload.id) {
    await db.cards.update(payload.id, {
      deckId: payload.deckId,
      front: payload.front,
      back: payload.back,
      score: payload.score,
      customTestType: payload.customTestType,
      options: payload.options
    })
  } else {
    await db.cards.add({
      deckId: payload.deckId,
      front: payload.front,
      back: payload.back,
      score: payload.score,
      customTestType: payload.customTestType,
      options: payload.options,
      createdAt: Date.now(),
      timesReviewed: 0,
      timesCorrect: 0
    })
  }
  await refreshData()
  isCardModalOpen.value = false
}

async function handleDeleteCard(cardId: number) {
  const confirmDelete = window.confirm('¿Deseas eliminar esta tarjeta?')
  if (!confirmDelete) return

  await db.cards.delete(cardId)
  await refreshData()
}

// Evaluation Score Update Handler
async function handleUpdateCardScore(payload: { cardId: number; newScore: number; isCorrect: boolean }) {
  const card = await db.cards.get(payload.cardId)
  if (!card) return

  await db.cards.update(payload.cardId, {
    score: payload.newScore,
    lastReviewedAt: Date.now(),
    timesReviewed: (card.timesReviewed || 0) + 1,
    timesCorrect: (card.timesCorrect || 0) + (payload.isCorrect ? 1 : 0)
  })

  // Refresh reactive cards state so probability weights and displays update in real time
  await refreshData()
}

// Import Handlers
async function handleImportedCards(payload: { deckName: string; deckId?: number; cards: ParsedCardItem[] }) {
  let targetId = payload.deckId

  if (!targetId) {
    targetId = await db.decks.add({
      name: payload.deckName,
      description: 'Mazo importado desde archivo',
      createdAt: Date.now(),
      updatedAt: Date.now()
    })
  }

  const newCards: Omit<Card, 'id'>[] = payload.cards.map(c => ({
    deckId: targetId!,
    front: c.front,
    back: c.back,
    score: c.score ?? 0,
    customTestType: c.customTestType || 'auto',
    options: c.options,
    createdAt: Date.now(),
    timesReviewed: 0,
    timesCorrect: 0
  }))

  await db.cards.bulkAdd(newCards)
  await refreshData()
}

async function handleImportedJSON(payload: { decks: Array<{ name: string; description?: string; cards: Array<any> }> }) {
  for (const d of payload.decks) {
    const deckId = await db.decks.add({
      name: d.name,
      description: d.description,
      createdAt: Date.now(),
      updatedAt: Date.now()
    })

    const cardsToAdd: Omit<Card, 'id'>[] = d.cards.map(c => ({
      deckId,
      front: c.front,
      back: c.back,
      score: c.score ?? 0,
      customTestType: c.customTestType || 'auto',
      options: c.options,
      createdAt: Date.now(),
      timesReviewed: 0,
      timesCorrect: 0
    }))

    await db.cards.bulkAdd(cardsToAdd)
  }

  await refreshData()
}

// Markdown Documents CRUD
async function handleImportMarkdownFiles(files: Array<{ title: string; filename: string; content: string }>) {
  const now = Date.now()
  const docsToAdd: Omit<MarkdownDocument, 'id'>[] = files.map((f, idx) => ({
    title: f.title,
    filename: f.filename,
    content: f.content,
    createdAt: now + idx,
    updatedAt: now + idx
  }))
  await db.documents.bulkAdd(docsToAdd)
  await refreshData()
}

async function handleRenameDocument(payload: { id: number; title: string }) {
  await db.documents.update(payload.id, {
    title: payload.title,
    updatedAt: Date.now()
  })
  await refreshData()
}

async function handleDeleteDocument(id: number) {
  const confirmDelete = window.confirm('¿Deseas eliminar este documento Markdown?')
  if (!confirmDelete) return
  await db.documents.delete(id)
  await refreshData()
}
</script>

<template>
  <div class="app-layout">
    <Navbar
      :current-view="currentView"
      :current-deck-name="activeDeckName"
      @navigate="navigateTo"
      @open-import-export="isImportExportModalOpen = true"
    />

    <main class="main-container">
      <div v-if="isLoading" class="loading-state">
        <p>Cargando tarjetas y base de datos local...</p>
      </div>

      <!-- 1. Decks List View -->
      <DeckList
        v-else-if="currentView === 'decks'"
        :decks="decks"
        :cards="cards"
        @create-deck="openCreateDeckModal"
        @create-card="openCreateCardModal"
        @edit-deck="openEditDeckModal"
        @delete-deck="handleDeleteDeck"
        @manage-cards="openDeckDetail"
        @start-study="startStudy"
        @start-eval="startEval"
      />

      <!-- 2. Deck Detail View (Manage cards in deck) -->
      <DeckDetail
        v-else-if="currentView === 'deck-detail' && activeDeck"
        :deck="activeDeck"
        :cards="activeSessionCards"
        @back="currentView = 'decks'"
        @create-card="openCreateCardModal"
        @edit-card="openEditCardModal"
        @delete-card="handleDeleteCard"
        @start-study="startStudy"
        @start-eval="startEval"
      />

      <!-- 3. Study Session View -->
      <StudySession
        v-else-if="currentView === 'study'"
        :deck-name="activeDeckName"
        :cards="activeSessionCards"
        @exit="exitSession"
      />

      <!-- 4. Evaluation Session View -->
      <EvaluationSession
        v-else-if="currentView === 'eval'"
        :deck-name="activeDeckName"
        :cards="activeSessionCards"
        @exit="exitSession"
        @update-card-score="handleUpdateCardScore"
      />

      <!-- 5. Markdown Documents View -->
      <DocumentsView
        v-else-if="currentView === 'documents'"
        :documents="documents"
        @import-files="handleImportMarkdownFiles"
        @rename-doc="handleRenameDocument"
        @delete-doc="handleDeleteDocument"
      />
    </main>

    <!-- Modals -->
    <DeckEditorModal
      v-if="isDeckModalOpen"
      :deck="editingDeck"
      @close="isDeckModalOpen = false"
      @save="handleSaveDeck"
    />

    <CardEditorModal
      v-if="isCardModalOpen"
      :card="editingCard"
      :decks="decks"
      :default-deck-id="cardDefaultDeckId"
      @close="isCardModalOpen = false"
      @save="handleSaveCard"
    />

    <ImportExportModal
      v-if="isImportExportModalOpen"
      :decks="decks"
      :all-cards="cards"
      @close="isImportExportModalOpen = false"
      @imported-cards="handleImportedCards"
      @imported-json="handleImportedJSON"
    />
  </div>
</template>

<style scoped>
.app-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.main-container {
  max-width: 1200px;
  width: 100%;
  margin: 0 auto;
  padding: 1.5rem;
  flex: 1;
}

.loading-state {
  text-align: center;
  padding: 4rem 1rem;
  color: var(--text-muted);
}
</style>
