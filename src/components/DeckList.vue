<script setup lang="ts">
import { computed } from 'vue'
import { Plus, BookOpen, Award, Sparkles, FolderPlus } from 'lucide-vue-next'
import type { Deck, Card } from '../db'
import DeckCard from './DeckCard.vue'

const props = defineProps<{
  decks: Deck[]
  cards: Card[]
}>()

const emit = defineEmits<{
  (e: 'create-deck'): void
  (e: 'create-card'): void
  (e: 'edit-deck', deck: Deck): void
  (e: 'delete-deck', deckId: number): void
  (e: 'manage-cards', deckId: number): void
  (e: 'start-study', deckId: number | 'all'): void
  (e: 'start-eval', deckId: number | 'all'): void
}>()

const totalCards = computed(() => props.cards.length)

const overallAvgScore = computed(() => {
  if (props.cards.length === 0) return 0
  const sum = props.cards.reduce((acc, c) => acc + c.score, 0)
  return Math.round(sum / props.cards.length)
})

function getCardsForDeck(deckId: number): Card[] {
  return props.cards.filter(c => c.deckId === deckId)
}
</script>

<template>
  <div class="deck-list-view">
    <!-- Hero / Summary Banner -->
    <div class="hero-banner">
      <div class="hero-content">
        <h1 class="hero-title">Mis Mazos de Estudio</h1>
        <p class="hero-subtitle">
          Aprende y retén conceptos con repetición adaptativa y evaluación inteligente.
        </p>

        <div class="hero-badges">
          <div class="metric-chip">
            <span class="metric-num">{{ decks.length }}</span>
            <span class="metric-txt">Mazos</span>
          </div>
          <div class="metric-chip">
            <span class="metric-num">{{ totalCards }}</span>
            <span class="metric-txt">Tarjetas</span>
          </div>
          <div class="metric-chip">
            <span class="metric-num">{{ overallAvgScore }} / 100</span>
            <span class="metric-txt">Puntaje Global</span>
          </div>
        </div>
      </div>

      <div class="hero-actions">
        <button class="btn-primary" @click="emit('create-deck')">
          <FolderPlus :size="18" />
          <span>Nuevo Mazo</span>
        </button>

        <button class="btn-secondary" @click="emit('create-card')">
          <Plus :size="18" />
          <span>Nueva Tarjeta</span>
        </button>
      </div>
    </div>

    <!-- Global Quick Study/Eval Bar (if multiple cards exist) -->
    <div v-if="totalCards > 0" class="global-actions-bar">
      <span class="global-label">Estudio general:</span>
      <button class="btn-quick-study" @click="emit('start-study', 'all')">
        <BookOpen :size="16" />
        <span>Estudiar Todo ({{ totalCards }})</span>
      </button>
      <button class="btn-quick-eval" @click="emit('start-eval', 'all')">
        <Award :size="16" />
        <span>Evaluar Todo (Priorizar difíciles)</span>
      </button>
    </div>

    <!-- Decks Grid -->
    <div v-if="decks.length > 0" class="decks-grid">
      <DeckCard
        v-for="deck in decks"
        :key="deck.id"
        :deck="deck"
        :cards="getCardsForDeck(deck.id!)"
        @start-study="emit('start-study', $event)"
        @start-eval="emit('start-eval', $event)"
        @manage-cards="emit('manage-cards', $event)"
        @edit-deck="emit('edit-deck', $event)"
        @delete-deck="emit('delete-deck', $event)"
      />
    </div>

    <!-- Empty State -->
    <div v-else class="empty-state">
      <div class="empty-icon">
        <Sparkles :size="36" />
      </div>
      <h3>No tienes mazos aún</h3>
      <p>Crea tu primer mazo de estudio o importa tarjetas desde un archivo CSV o JSON.</p>
      <div class="empty-actions">
        <button class="btn-primary" @click="emit('create-deck')">
          <FolderPlus :size="18" />
          <span>Crear Primer Mazo</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.deck-list-view {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.hero-banner {
  background: linear-gradient(135deg, var(--bg-card), var(--bg-surface));
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.75rem 2rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1.5rem;
  box-shadow: var(--shadow-sm);
}

.hero-title {
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-main);
}

.hero-subtitle {
  color: var(--text-muted);
  margin-top: 0.25rem;
  font-size: 0.95rem;
}

.hero-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 1rem;
}

.metric-chip {
  background-color: var(--bg-surface-hover);
  border: 1px solid var(--border-color);
  padding: 0.35rem 0.75rem;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.metric-num {
  font-weight: 700;
  color: var(--primary);
  font-size: 0.95rem;
}

.metric-txt {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.hero-actions {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  min-width: 170px;
}

.global-actions-bar {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 0.65rem 1rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.global-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-muted);
}

.btn-quick-study {
  background-color: var(--primary-light);
  color: var(--primary-text);
  border: 1px solid rgba(59, 130, 246, 0.3);
  padding: 0.45rem 0.85rem;
  border-radius: var(--radius-md);
  font-size: 0.85rem;
  font-weight: 600;
  max-width: 100%;
  white-space: normal;
  text-align: center;
}

.btn-quick-study:hover {
  background-color: var(--primary);
  color: #ffffff;
}

.btn-quick-eval {
  background-color: var(--success-bg);
  color: var(--success);
  border: 1px solid var(--success-border);
  padding: 0.45rem 0.85rem;
  border-radius: var(--radius-md);
  font-size: 0.85rem;
  font-weight: 600;
  max-width: 100%;
  white-space: normal;
  text-align: center;
}

.btn-quick-eval:hover {
  background-color: var(--success);
  color: #ffffff;
}

.decks-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: 1.25rem;
}

.empty-state {
  text-align: center;
  padding: 4rem 2rem;
  background-color: var(--bg-surface);
  border: 2px dashed var(--border-color);
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.empty-icon {
  background-color: var(--primary-light);
  color: var(--primary);
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.5rem;
}

.empty-state h3 {
  font-size: 1.25rem;
  font-weight: 600;
}

.empty-state p {
  color: var(--text-muted);
  max-width: 400px;
  font-size: 0.95rem;
}

.empty-actions {
  margin-top: 1rem;
}

@media (max-width: 768px) {
  .hero-banner {
    flex-direction: column;
    align-items: stretch;
    padding: 1.25rem;
    gap: 1rem;
  }
  .hero-title {
    font-size: 1.4rem;
  }
  .hero-actions {
    flex-direction: row;
    flex-wrap: wrap;
    min-width: 0;
  }
  .hero-actions button {
    flex: 1 1 140px;
  }
}

@media (max-width: 640px) {
  .global-actions-bar button {
    flex: 1 1 auto;
  }
}
</style>
