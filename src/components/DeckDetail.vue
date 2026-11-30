<script setup lang="ts">
import { ref, computed } from 'vue'
import { Plus, BookOpen, Award, ArrowLeft, Search, Trash2, Edit, FileSpreadsheet } from 'lucide-vue-next'
import type { Deck, Card } from '../db'
import { exportDeckToCSV, downloadFile } from '../core/io'

const props = defineProps<{
  deck: Deck
  cards: Card[]
}>()

const emit = defineEmits<{
  (e: 'back'): void
  (e: 'create-card', deckId: number): void
  (e: 'edit-card', card: Card): void
  (e: 'delete-card', cardId: number): void
  (e: 'start-study', deckId: number): void
  (e: 'start-eval', deckId: number): void
}>()

const searchQuery = ref('')
const sortBy = ref<'score-asc' | 'score-desc' | 'date-desc'>('score-asc')

const filteredCards = computed(() => {
  let result = [...props.cards]

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase()
    result = result.filter(c =>
      c.front.toLowerCase().includes(q) || c.back.toLowerCase().includes(q)
    )
  }

  if (sortBy.value === 'score-asc') {
    result.sort((a, b) => a.score - b.score)
  } else if (sortBy.value === 'score-desc') {
    result.sort((a, b) => b.score - a.score)
  } else if (sortBy.value === 'date-desc') {
    result.sort((a, b) => b.createdAt - a.createdAt)
  }

  return result
})

function getScoreBadgeClass(score: number): string {
  if (score >= 70) return 'badge-high'
  if (score >= 35) return 'badge-mid'
  return 'badge-low'
}

function formatTestType(type?: Card['customTestType']): string {
  switch (type) {
    case 'multiple_choice':
      return 'Opción múltiple'
    case 'true_false':
      return 'Falso / Verdadero'
    case 'text':
      return 'Escribir'
    case 'cloze':
      return 'Completar'
    default:
      return 'Automático'
  }
}

function handleExportCSV() {
  const csv = exportDeckToCSV(props.cards)
  const filename = `${props.deck.name.replace(/\s+/g, '_')}_flashcards.csv`
  downloadFile(filename, csv, 'text/csv;charset=utf-8;')
}
</script>

<template>
  <div class="deck-detail-view">
    <!-- Header -->
    <div class="detail-header">
      <div class="header-left">
        <button class="btn-back" @click="emit('back')">
          <ArrowLeft :size="18" />
          <span>Volver a Mazos</span>
        </button>
        <h2 class="deck-title">{{ deck.name }}</h2>
        <p v-if="deck.description" class="deck-desc">{{ deck.description }}</p>
      </div>

      <div class="header-actions">
        <button
          class="btn-primary"
          :disabled="cards.length === 0"
          @click="emit('start-eval', deck.id!)"
        >
          <Award :size="18" />
          <span>Evaluar Mazo</span>
        </button>

        <button
          class="btn-secondary"
          :disabled="cards.length === 0"
          @click="emit('start-study', deck.id!)"
        >
          <BookOpen :size="18" />
          <span>Estudiar</span>
        </button>

        <button class="btn-primary" @click="emit('create-card', deck.id!)">
          <Plus :size="18" />
          <span>Nueva Tarjeta</span>
        </button>
      </div>
    </div>

    <!-- Filters & Actions Bar -->
    <div class="controls-bar">
      <div class="search-box">
        <Search :size="18" class="search-icon" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Buscar concepto o respuesta..."
        />
      </div>

      <div class="sort-actions">
        <select v-model="sortBy" class="select-sort">
          <option value="score-asc">Menor puntuación primero (Prioridad)</option>
          <option value="score-desc">Mayor puntuación primero</option>
          <option value="date-desc">Más recientes primero</option>
        </select>

        <button
          class="btn-icon-text"
          :disabled="cards.length === 0"
          @click="handleExportCSV"
          title="Descargar este mazo en formato CSV"
        >
          <FileSpreadsheet :size="16" />
          <span>CSV</span>
        </button>
      </div>
    </div>

    <!-- Cards List -->
    <div v-if="filteredCards.length > 0" class="cards-list">
      <div
        v-for="card in filteredCards"
        :key="card.id"
        class="card-row"
      >
        <div class="card-info">
          <div class="card-front">
            <span class="label-tiny">Pregunta / Concepto</span>
            <div class="card-text-front">{{ card.front }}</div>
          </div>

          <div class="card-back">
            <span class="label-tiny">Respuesta / Descripción</span>
            <div class="card-text-back">{{ card.back }}</div>
          </div>
        </div>

        <div class="card-meta">
          <div class="score-badge-area">
            <span class="badge" :class="getScoreBadgeClass(card.score)">
              {{ card.score }} / 100 pts
            </span>
            <span v-if="card.customTestType && card.customTestType !== 'auto'" class="type-tag">
              {{ formatTestType(card.customTestType) }}
              <template v-if="card.customTestType === 'multiple_choice' && card.options?.length">
                ({{ card.options.length }} opc.)
              </template>
            </span>
          </div>

          <div class="card-row-actions">
            <button
              class="btn-icon-subtle"
              @click="emit('edit-card', card)"
              title="Editar tarjeta"
            >
              <Edit :size="16" />
            </button>
            <button
              class="btn-icon-subtle btn-danger-subtle"
              @click="emit('delete-card', card.id!)"
              title="Eliminar tarjeta"
            >
              <Trash2 :size="16" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Empty Cards State -->
    <div v-else class="empty-cards">
      <p v-if="searchQuery">No se encontraron tarjetas que coincidan con la búsqueda.</p>
      <div v-else>
        <p>Este mazo todavía no tiene tarjetas.</p>
        <button class="btn-primary" style="margin-top: 1rem;" @click="emit('create-card', deck.id!)">
          <Plus :size="18" />
          <span>Agregar Primera Tarjeta</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.deck-detail-view {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.detail-header {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.5rem;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1.5rem;
  flex-wrap: wrap;
}

.header-left {
  min-width: 0;
  flex: 1 1 280px;
}

.btn-back {
  color: var(--text-muted);
  font-size: 0.875rem;
  margin-bottom: 0.5rem;
  padding: 0;
}

.btn-back:hover {
  color: var(--text-main);
}

.deck-title {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--text-main);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.deck-desc {
  color: var(--text-muted);
  font-size: 0.95rem;
  margin-top: 0.25rem;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.header-actions {
  display: flex;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.controls-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.search-box {
  position: relative;
  flex: 1;
  min-width: min(100%, 220px);
}

.search-icon {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
}

.search-box input {
  padding-left: 2.25rem;
}

.sort-actions {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
  max-width: 100%;
}

.select-sort {
  width: auto;
  min-width: 0;
  flex: 1 1 180px;
  font-size: 0.875rem;
}

.btn-icon-text {
  background-color: var(--bg-surface);
  color: var(--text-main);
  border: 1px solid var(--border-color);
  padding: 0.625rem 0.85rem;
  border-radius: var(--radius-md);
  font-size: 0.875rem;
}

.btn-icon-text:hover:not(:disabled) {
  background-color: var(--bg-surface-hover);
}

.cards-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.card-row {
  background-color: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1.1rem 1.25rem;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1.5rem;
  transition: border-color 0.15s ease;
}

.card-row:hover {
  border-color: var(--primary);
}

.card-info {
  flex: 1;
  min-width: 0;
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

.card-front,
.card-back {
  min-width: 0;
}

.label-tiny {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
  font-weight: 700;
  display: block;
  margin-bottom: 0.2rem;
}

.card-text-front {
  font-weight: 600;
  color: var(--text-main);
  line-height: 1.4;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.card-text-back {
  color: var(--text-main);
  line-height: 1.4;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.card-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.75rem;
  min-width: 120px;
}

.score-badge-area {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.25rem;
}

.type-tag {
  font-size: 0.7rem;
  color: var(--text-muted);
  background-color: var(--bg-surface-hover);
  padding: 0.1rem 0.4rem;
  border-radius: var(--radius-sm);
}

.card-row-actions {
  display: flex;
  gap: 0.35rem;
}

.btn-icon-subtle {
  color: var(--text-muted);
  padding: 0.35rem;
  border-radius: var(--radius-sm);
}

.btn-icon-subtle:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-main);
}

.btn-danger-subtle:hover {
  background-color: var(--danger-bg);
  color: var(--danger);
}

.empty-cards {
  text-align: center;
  padding: 3rem 1.5rem;
  background-color: var(--bg-surface);
  border: 1px dashed var(--border-color);
  border-radius: var(--radius-md);
  color: var(--text-muted);
}

@media (max-width: 768px) {
  .detail-header {
    padding: 1.15rem;
    gap: 1rem;
  }
  .deck-title {
    font-size: 1.25rem;
  }
  .header-actions {
    width: 100%;
  }
  .header-actions button {
    flex: 1 1 auto;
  }
  .sort-actions {
    width: 100%;
  }
  .card-info {
    grid-template-columns: 1fr;
    gap: 0.75rem;
  }
  .card-row {
    flex-direction: column;
    align-items: stretch;
  }
  .card-meta {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    min-width: 0;
    width: 100%;
    border-top: 1px solid var(--border-color);
    padding-top: 0.75rem;
    margin-top: 0.5rem;
  }
  .score-badge-area {
    align-items: flex-start;
  }
}
</style>
