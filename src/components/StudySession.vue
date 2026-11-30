<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { ArrowLeft, ArrowRight, RotateCw, Shuffle, X } from 'lucide-vue-next'
import type { Card } from '../db'

const props = defineProps<{
  deckName: string
  cards: Card[]
}>()

const emit = defineEmits<{
  (e: 'exit'): void
}>()

const studyCards = ref<Card[]>([...props.cards])
const currentIndex = ref(0)
const isFlipped = ref(false)

const currentCard = computed(() => studyCards.value[currentIndex.value] || null)

function flipCard() {
  isFlipped.value = !isFlipped.value
}

function nextCard() {
  if (currentIndex.value < studyCards.value.length - 1) {
    currentIndex.value++
    isFlipped.value = false
  }
}

function prevCard() {
  if (currentIndex.value > 0) {
    currentIndex.value--
    isFlipped.value = false
  }
}

function shuffleCards() {
  studyCards.value = [...studyCards.value].sort(() => Math.random() - 0.5)
  currentIndex.value = 0
  isFlipped.value = false
}

function handleKeydown(e: KeyboardEvent) {
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault()
    flipCard()
  } else if (e.code === 'ArrowRight') {
    e.preventDefault()
    nextCard()
  } else if (e.code === 'ArrowLeft') {
    e.preventDefault()
    prevCard()
  } else if (e.code === 'Escape') {
    emit('exit')
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})

function getScoreBadgeClass(score: number): string {
  if (score >= 70) return 'badge-high'
  if (score >= 35) return 'badge-mid'
  return 'badge-low'
}
</script>

<template>
  <div class="study-session">
    <!-- Header -->
    <div class="study-header">
      <div class="study-meta">
        <button class="btn-exit" @click="emit('exit')">
          <X :size="18" />
          <span>Finalizar</span>
        </button>
        <span class="study-deck-title">{{ deckName }}</span>
      </div>

      <div class="study-progress">
        <span>Tarjeta <strong>{{ currentIndex + 1 }}</strong> de <strong>{{ studyCards.length }}</strong></span>
        <button class="btn-shuffle" @click="shuffleCards" title="Mezclar orden de tarjetas">
          <Shuffle :size="16" />
        </button>
      </div>
    </div>

    <!-- Main Flip Card Area -->
    <div class="card-scene" @click="flipCard">
      <div class="flashcard-3d" :class="{ 'is-flipped': isFlipped }">
        <!-- Front Face -->
        <div class="card-face card-front">
          <div class="card-top-bar">
            <span class="face-badge face-front-badge">Pregunta / Concepto</span>
            <span v-if="currentCard" class="badge" :class="getScoreBadgeClass(currentCard.score)">
              Puntaje: {{ currentCard.score }}/100
            </span>
          </div>

          <div class="card-content">
            <p class="card-text">{{ currentCard?.front }}</p>
          </div>

          <div class="card-bottom-hint">
            <span>Haz clic o presiona <strong>Espacio</strong> para voltear</span>
            <RotateCw :size="16" />
          </div>
        </div>

        <!-- Back Face -->
        <div class="card-face card-back">
          <div class="card-top-bar">
            <span class="face-badge face-back-badge">Respuesta / Explicación</span>
            <span v-if="currentCard" class="badge" :class="getScoreBadgeClass(currentCard.score)">
              Puntaje: {{ currentCard.score }}/100
            </span>
          </div>

          <div class="card-content">
            <p class="card-text card-text-answer">{{ currentCard?.back }}</p>
          </div>

          <div class="card-bottom-hint">
            <span>Haz clic o presiona <strong>Espacio</strong> para volver</span>
            <RotateCw :size="16" />
          </div>
        </div>
      </div>
    </div>

    <!-- Navigation Bar -->
    <div class="study-controls">
      <button
        class="btn-secondary"
        :disabled="currentIndex === 0"
        @click="prevCard"
        title="Flecha izquierda"
      >
        <ArrowLeft :size="18" />
        <span>Anterior</span>
      </button>

      <button class="btn-primary btn-flip" @click="flipCard">
        <RotateCw :size="18" />
        <span>Voltear Tarjeta</span>
      </button>

      <button
        class="btn-secondary"
        :disabled="currentIndex === studyCards.length - 1"
        @click="nextCard"
        title="Flecha derecha"
      >
        <span>Siguiente</span>
        <ArrowRight :size="18" />
      </button>
    </div>

    <!-- Keyboard Shortcuts Legend -->
    <div class="shortcuts-legend">
      <span>Atajos: <strong>[Espacio]</strong> Voltear • <strong>[← / →]</strong> Navegar • <strong>[Esc]</strong> Salir</span>
    </div>
  </div>
</template>

<style scoped>
.study-session {
  max-width: 800px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 0.5rem 0;
}

.study-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
}

.study-meta {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
  flex: 1 1 auto;
}

.btn-exit {
  color: var(--text-muted);
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
  padding: 0.45rem 0.85rem;
  border-radius: var(--radius-md);
  font-size: 0.85rem;
  flex-shrink: 0;
}

.btn-exit:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-main);
}

.study-deck-title {
  font-weight: 600;
  font-size: 1.1rem;
  color: var(--text-main);
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.study-progress {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.9rem;
  color: var(--text-muted);
  flex-shrink: 0;
}

.btn-shuffle {
  color: var(--text-muted);
  padding: 0.4rem;
  border-radius: var(--radius-sm);
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
}

.btn-shuffle:hover {
  color: var(--text-main);
  background-color: var(--bg-surface-hover);
}

/* 3D Card Scene */
.card-scene {
  perspective: 1200px;
  cursor: pointer;
  user-select: none;
}

.flashcard-3d {
  position: relative;
  width: 100%;
  min-height: 380px;
  transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);
  transform-style: preserve-3d;
}

.flashcard-3d.is-flipped {
  transform: rotateY(180deg);
}

.card-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  border-radius: var(--radius-lg);
  padding: 2rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: var(--shadow-md);
  border: 2px solid var(--border-color);
  background-color: var(--bg-card);
}

.card-front {
  background: linear-gradient(145deg, var(--bg-card), var(--bg-surface));
}

.card-back {
  background: linear-gradient(145deg, var(--bg-surface), var(--bg-surface-hover));
  transform: rotateY(180deg);
  border-color: var(--primary);
}

.card-top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.face-badge {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 0.25rem 0.6rem;
  border-radius: var(--radius-sm);
}

.face-front-badge {
  background-color: var(--primary-light);
  color: var(--primary-text);
}

.face-back-badge {
  background-color: var(--success-bg);
  color: var(--success);
}

.card-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem 0;
  text-align: center;
}

.card-text {
  font-size: 1.5rem;
  line-height: 1.5;
  font-weight: 600;
  color: var(--text-main);
  max-width: 100%;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.card-text-answer {
  font-weight: 500;
  font-size: 1.35rem;
}

.card-bottom-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  color: var(--text-muted);
  font-size: 0.825rem;
}

.study-controls {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1rem;
}

.btn-flip {
  min-width: 180px;
}

.shortcuts-legend {
  text-align: center;
  font-size: 0.8rem;
  color: var(--text-muted);
}

@media (max-width: 640px) {
  .study-deck-title {
    font-size: 1rem;
  }
  .study-progress {
    width: 100%;
    justify-content: space-between;
  }
  .flashcard-3d {
    min-height: 320px;
  }
  .card-face {
    padding: 1.25rem;
  }
  .card-text {
    font-size: 1.2rem;
  }
  .card-text-answer {
    font-size: 1.1rem;
  }
  .card-bottom-hint {
    text-align: center;
    flex-wrap: wrap;
  }
  .study-controls {
    flex-wrap: wrap;
  }
  .study-controls button {
    flex: 1;
  }
  .btn-flip {
    order: -1;
    width: 100%;
    min-width: 0;
  }
}
</style>
