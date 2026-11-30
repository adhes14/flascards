<script setup lang="ts">
import { computed } from 'vue'
import { BookOpen, Award, Layers, Trash2, Edit2 } from 'lucide-vue-next'
import type { Deck, Card } from '../db'

const props = defineProps<{
  deck: Deck
  cards: Card[]
}>()

const emit = defineEmits<{
  (e: 'start-study', deckId: number): void
  (e: 'start-eval', deckId: number): void
  (e: 'manage-cards', deckId: number): void
  (e: 'edit-deck', deck: Deck): void
  (e: 'delete-deck', deckId: number): void
}>()

const avgScore = computed(() => {
  if (props.cards.length === 0) return 0
  const sum = props.cards.reduce((acc, c) => acc + c.score, 0)
  return Math.round(sum / props.cards.length)
})

const scoreColorClass = computed(() => {
  if (avgScore.value >= 70) return 'score-high'
  if (avgScore.value >= 35) return 'score-mid'
  return 'score-low'
})

const lowScoreCount = computed(() => {
  return props.cards.filter(c => c.score < 30).length
})
</script>

<template>
  <div class="deck-card">
    <div class="deck-header">
      <div class="deck-title-area">
        <h3 class="deck-title">{{ deck.name }}</h3>
        <p v-if="deck.description" class="deck-description">{{ deck.description }}</p>
      </div>

      <div class="deck-menu">
        <button
          class="btn-icon"
          @click="emit('edit-deck', deck)"
          title="Editar mazo"
        >
          <Edit2 :size="16" />
        </button>
        <button
          class="btn-icon btn-icon-danger"
          @click="emit('delete-deck', deck.id!)"
          title="Eliminar mazo"
        >
          <Trash2 :size="16" />
        </button>
      </div>
    </div>

    <!-- Stats & Progress -->
    <div class="deck-stats">
      <div class="stat-item">
        <span class="stat-label">Total tarjetas:</span>
        <span class="stat-value">{{ cards.length }}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">Puntaje promedio:</span>
        <span class="score-pill" :class="scoreColorClass">{{ avgScore }} / 100</span>
      </div>
    </div>

    <div class="progress-bar-container">
      <div
        class="progress-bar-fill"
        :class="scoreColorClass"
        :style="{ width: `${avgScore}%` }"
      ></div>
    </div>

    <div v-if="lowScoreCount > 0" class="deck-alert">
      💡 <strong>{{ lowScoreCount }}</strong> {{ lowScoreCount === 1 ? 'tarjeta necesita' : 'tarjetas necesitan' }} refuerzo
    </div>

    <!-- Actions -->
    <div class="deck-actions">
      <button
        class="btn-action btn-study"
        :disabled="cards.length === 0"
        @click="emit('start-study', deck.id!)"
        title="Repasar conceptos cara a cara"
      >
        <BookOpen :size="16" />
        <span>Estudio</span>
      </button>

      <button
        class="btn-action btn-eval"
        :disabled="cards.length === 0"
        @click="emit('start-eval', deck.id!)"
        title="Evaluar retención con preguntas interactivas"
      >
        <Award :size="16" />
        <span>Evaluación</span>
      </button>

      <button
        class="btn-action btn-manage"
        @click="emit('manage-cards', deck.id!)"
        title="Ver y editar tarjetas del mazo"
      >
        <Layers :size="16" />
        <span>Cartas</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.deck-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.25rem;
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
}

.deck-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
  border-color: var(--primary);
}

.deck-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
  min-width: 0;
}

.deck-title-area {
  flex: 1;
  min-width: 0;
}

.deck-title {
  font-size: 1.15rem;
  font-weight: 600;
  color: var(--text-main);
  line-height: 1.3;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.deck-description {
  font-size: 0.875rem;
  color: var(--text-muted);
  margin-top: 0.25rem;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.deck-menu {
  display: flex;
  gap: 0.25rem;
  flex-shrink: 0;
}

.btn-icon {
  color: var(--text-muted);
  padding: 0.35rem;
  border-radius: var(--radius-sm);
}

.btn-icon:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-main);
}

.btn-icon-danger:hover {
  color: var(--danger);
  background-color: var(--danger-bg);
}

.deck-stats {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem 0.75rem;
  font-size: 0.875rem;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.stat-label {
  color: var(--text-muted);
}

.stat-value {
  font-weight: 600;
  color: var(--text-main);
}

.score-pill {
  padding: 0.15rem 0.5rem;
  border-radius: var(--radius-full);
  font-size: 0.75rem;
  font-weight: 700;
}

.progress-bar-container {
  width: 100%;
  height: 6px;
  background-color: var(--border-color);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  border-radius: var(--radius-full);
  transition: width 0.3s ease;
}

.score-high {
  background-color: var(--success);
  color: #ffffff;
}

.score-mid {
  background-color: var(--warning);
  color: #ffffff;
}

.score-low {
  background-color: var(--danger);
  color: #ffffff;
}

.deck-alert {
  font-size: 0.8rem;
  color: var(--text-muted);
  background-color: var(--bg-surface-hover);
  padding: 0.35rem 0.65rem;
  border-radius: var(--radius-sm);
}

.deck-actions {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 0.5rem;
  margin-top: auto;
}

.btn-action {
  font-size: 0.825rem;
  padding: 0.55rem 0.5rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background-color: var(--bg-surface);
  color: var(--text-main);
  white-space: nowrap;
  min-width: 0;
}

.btn-action:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-study:hover:not(:disabled) {
  background-color: var(--primary-light);
  color: var(--primary);
  border-color: var(--primary);
}

.btn-eval:hover:not(:disabled) {
  background-color: var(--success-bg);
  color: var(--success);
  border-color: var(--success);
}

.btn-manage:hover:not(:disabled) {
  background-color: var(--bg-surface-hover);
}

@media (max-width: 420px) {
  .deck-card {
    padding: 1rem;
  }

  .deck-actions {
    gap: 0.35rem;
  }

  .btn-action {
    font-size: 0.76rem;
    padding: 0.5rem 0.3rem;
    gap: 0.25rem;
  }
}
</style>
