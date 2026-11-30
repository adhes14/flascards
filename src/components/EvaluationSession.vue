<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { X, CheckCircle, XCircle, ArrowRight, Sparkles } from 'lucide-vue-next'
import type { Card } from '../db'
import { selectNextCard } from '../core/scheduler'
import { calculateNewScore } from '../core/scoring'
import { checkAnswer } from '../core/normalizer'
import { buildEvaluationQuestion, type EvaluationQuestion } from '../core/evaluator'

const props = defineProps<{
  deckName: string
  cards: Card[]
}>()

const emit = defineEmits<{
  (e: 'exit'): void
  (e: 'update-card-score', payload: { cardId: number; newScore: number; isCorrect: boolean }): void
}>()

// Session State
const currentCard = ref<Card | null>(null)
const currentQuestion = ref<EvaluationQuestion | null>(null)
const previousCardId = ref<number | undefined>(undefined)

// User Inputs
const selectedChoice = ref<string>('')
const textInput = ref<string>('')
const clozeInputs = ref<Record<number, string>>({})

// Evaluation State
const isEvaluated = ref<boolean>(false)
const isCorrect = ref<boolean>(false)
const scoreDelta = ref<number>(0)
const newScore = ref<number>(0)

// Session Metrics
const sessionTotalAnswered = ref<number>(0)
const sessionCorrect = ref<number>(0)

function loadNextQuestion() {
  isEvaluated.value = false
  selectedChoice.value = ''
  textInput.value = ''
  clozeInputs.value = {}

  const next = selectNextCard(props.cards, previousCardId.value)
  if (!next) {
    currentCard.value = null
    currentQuestion.value = null
    return
  }

  currentCard.value = next
  previousCardId.value = next.id
  currentQuestion.value = buildEvaluationQuestion(next, props.cards)
}

onMounted(() => {
  loadNextQuestion()
})

function submitAnswer() {
  if (!currentCard.value || !currentQuestion.value || isEvaluated.value) return

  let correct = false
  const q = currentQuestion.value

  if (q.type === 'multiple_choice' || q.type === 'true_false') {
    if (!selectedChoice.value) return
    correct = selectedChoice.value === q.correctAnswer
  } else if (q.type === 'text') {
    if (!textInput.value.trim()) return
    correct = checkAnswer(textInput.value, q.expectedAnswer)
  } else if (q.type === 'cloze') {
    // Check all blanks
    let allBlanksCorrect = true
    for (const blank of q.blanks) {
      const userWord = clozeInputs.value[blank.id] || ''
      if (!checkAnswer(userWord, blank.expectedWord)) {
        allBlanksCorrect = false
        break
      }
    }
    correct = allBlanksCorrect
  }

  isCorrect.value = correct
  isEvaluated.value = true

  const oldScore = currentCard.value.score
  const calculatedScore = calculateNewScore(oldScore, correct)
  newScore.value = calculatedScore
  scoreDelta.value = calculatedScore - oldScore

  sessionTotalAnswered.value++
  if (correct) sessionCorrect.value++

  // Emit update to persist in IndexedDB
  emit('update-card-score', {
    cardId: currentCard.value.id!,
    newScore: calculatedScore,
    isCorrect: correct
  })
}

function handleKeydown(e: KeyboardEvent) {
  if (!isEvaluated.value && currentQuestion.value?.type === 'true_false') {
    const key = e.key.toLowerCase()
    if (key === 'v' || key === '1') {
      selectedChoice.value = 'Verdadero'
      return
    }
    if (key === 'f' || key === '2') {
      selectedChoice.value = 'Falso'
      return
    }
  }

  if (e.key === 'Enter' && !isEvaluated.value) {
    // Only submit if input is active or choice is selected
    if (
      ((currentQuestion.value?.type === 'multiple_choice' || currentQuestion.value?.type === 'true_false') && selectedChoice.value) ||
      (currentQuestion.value?.type === 'text' && textInput.value.trim()) ||
      (currentQuestion.value?.type === 'cloze')
    ) {
      e.preventDefault()
      submitAnswer()
    }
  } else if ((e.key === 'Enter' || e.code === 'Space') && isEvaluated.value) {
    e.preventDefault()
    loadNextQuestion()
  }
}

function getScoreBadgeClass(score: number): string {
  if (score >= 70) return 'badge-high'
  if (score >= 35) return 'badge-mid'
  return 'badge-low'
}
</script>

<template>
  <div class="eval-session" @keydown="handleKeydown">
    <!-- Header -->
    <div class="eval-header">
      <div class="eval-meta">
        <button class="btn-exit" @click="emit('exit')">
          <X :size="18" />
          <span>Finalizar</span>
        </button>
        <span class="eval-deck-title">{{ deckName }}</span>
      </div>

      <div class="session-stats">
        <div class="stat-badge">
          <span>Respuestas: <strong>{{ sessionTotalAnswered }}</strong></span>
        </div>
        <div class="stat-badge" v-if="sessionTotalAnswered > 0">
          <span>Aciertos: <strong class="text-success">{{ sessionCorrect }}</strong></span>
        </div>
      </div>
    </div>

    <!-- Active Question Container -->
    <div v-if="currentCard && currentQuestion" class="eval-card-container">
      <!-- Question Prompt Area -->
      <div class="eval-prompt-card">
        <div class="prompt-top-bar">
          <div class="prompt-top-left">
            <span class="eval-mode-tag">
              <template v-if="currentQuestion.type === 'multiple_choice'">Opción Múltiple</template>
              <template v-else-if="currentQuestion.type === 'true_false'">Falso / Verdadero</template>
              <template v-else-if="currentQuestion.type === 'cloze'">Completar lo Restante</template>
              <template v-else>Escribir Respuesta</template>
            </span>

            <span
              v-if="currentCard.id !== undefined"
              class="card-id-subtle"
              :title="`ID de tarjeta: ${currentCard.id}`"
            >
              #{{ currentCard.id }}
            </span>
          </div>

          <span class="badge" :class="getScoreBadgeClass(currentCard.score)">
            Puntaje: {{ currentCard.score }} / 100
          </span>
        </div>

        <div class="prompt-content">
          <span class="prompt-label">Concepto o Pregunta:</span>
          <h2 class="prompt-text">{{ currentCard.front }}</h2>
        </div>
      </div>

      <!-- Interactive Answer Area -->
      <div class="eval-interactive-area" :class="{ 'evaluated-state': isEvaluated }">
        <!-- 1. Multiple Choice -->
        <div v-if="currentQuestion.type === 'multiple_choice'" class="choice-options">
          <button
            v-for="(option, idx) in currentQuestion.options"
            :key="idx"
            class="choice-btn"
            :class="{
              'is-selected': selectedChoice === option,
              'is-correct': isEvaluated && option === currentQuestion.correctAnswer,
              'is-wrong': isEvaluated && selectedChoice === option && option !== currentQuestion.correctAnswer
            }"
            :disabled="isEvaluated"
            @click="selectedChoice = option"
          >
            <span class="choice-letter">{{ String.fromCharCode(65 + idx) }}</span>
            <span class="choice-text">{{ option }}</span>
          </button>
        </div>

        <!-- 1.5 True / False -->
        <div v-else-if="currentQuestion.type === 'true_false'" class="tf-choice-options">
          <button
            v-for="option in (['Verdadero', 'Falso'] as const)"
            :key="option"
            class="choice-btn tf-choice-btn"
            :class="{
              'is-selected': selectedChoice === option,
              'is-correct': isEvaluated && option === currentQuestion.correctAnswer,
              'is-wrong': isEvaluated && selectedChoice === option && option !== currentQuestion.correctAnswer
            }"
            :disabled="isEvaluated"
            @click="selectedChoice = option"
          >
            <span class="choice-letter">{{ option === 'Verdadero' ? 'V' : 'F' }}</span>
            <span class="choice-text">{{ option }}</span>
          </button>
        </div>

        <!-- 2. Write Full Text -->
        <div v-else-if="currentQuestion.type === 'text'" class="text-input-area">
          <label class="input-label">Escribe la respuesta:</label>
          <input
            v-model="textInput"
            type="text"
            placeholder="Escribe aquí tu respuesta..."
            :disabled="isEvaluated"
            autofocus
            @keydown.enter="submitAnswer"
          />
        </div>

        <!-- 3. Fill In the Blanks (Cloze) -->
        <div v-else-if="currentQuestion.type === 'cloze'" class="cloze-area">
          <p class="cloze-guide">
            Completa las palabras faltantes indicadas en el texto:
          </p>

          <div class="cloze-text-display">
            {{ currentQuestion.maskedText }}
          </div>

          <div class="cloze-inputs-list">
            <div
              v-for="blank in currentQuestion.blanks"
              :key="blank.id"
              class="cloze-input-row"
            >
              <span class="blank-pill">#{{ blank.id }}</span>
              <input
                v-model="clozeInputs[blank.id]"
                type="text"
                :placeholder="`Palabra faltante #${blank.id}`"
                :disabled="isEvaluated"
              />
            </div>
          </div>
        </div>

        <!-- Submit Button (before evaluation) -->
        <div v-if="!isEvaluated" class="eval-submit-row">
          <button
            class="btn-primary btn-submit-eval"
            :disabled="
              ((currentQuestion.type === 'multiple_choice' || currentQuestion.type === 'true_false') && !selectedChoice) ||
              (currentQuestion.type === 'text' && !textInput.trim())
            "
            @click="submitAnswer"
          >
            <span>Comprobar respuesta</span>
          </button>
        </div>

        <!-- Result Feedback Banner (after evaluation) -->
        <div v-else class="eval-result-banner" :class="isCorrect ? 'banner-correct' : 'banner-wrong'">
          <div class="banner-header">
            <div class="banner-title-area">
              <CheckCircle v-if="isCorrect" :size="24" class="icon-result" />
              <XCircle v-else :size="24" class="icon-result" />
              <div>
                <h3 class="banner-title">{{ isCorrect ? '¡Excelente! Respuesta correcta' : 'Respuesta incorrecta' }}</h3>
                <span class="banner-score-delta">
                  {{ isCorrect ? `+5 puntos` : `-3 puntos` }} • Nuevo puntaje: {{ newScore }}/100
                </span>
              </div>
            </div>

            <button class="btn-primary btn-next-card" @click="loadNextQuestion">
              <span>Siguiente tarjeta</span>
              <ArrowRight :size="18" />
            </button>
          </div>

          <!-- Answer reveal if incorrect -->
          <div v-if="!isCorrect" class="reveal-expected">
            <span class="reveal-label">Respuesta esperada:</span>
            <p class="reveal-text">{{ currentCard.back }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Empty Cards / All done -->
    <div v-else class="eval-empty">
      <Sparkles :size="40" />
      <h3>No hay tarjetas disponibles</h3>
      <p>Agrega tarjetas al mazo para iniciar la evaluación.</p>
      <button class="btn-primary" @click="emit('exit')">
        <span>Volver</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.eval-session {
  max-width: 800px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.eval-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
}

.eval-meta {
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

.eval-deck-title {
  font-weight: 600;
  font-size: 1.1rem;
  color: var(--text-main);
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.session-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
}

.stat-badge {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
  padding: 0.35rem 0.75rem;
  border-radius: var(--radius-md);
  font-size: 0.85rem;
  color: var(--text-muted);
}

.text-success {
  color: var(--success);
}

.eval-card-container {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.eval-prompt-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.75rem 2rem;
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.prompt-top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.prompt-top-left {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.eval-mode-tag {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--primary-text);
  background-color: var(--primary-light);
  padding: 0.25rem 0.6rem;
  border-radius: var(--radius-sm);
}

.card-id-subtle {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--text-muted);
  opacity: 0.72;
  user-select: text;
}

.prompt-content {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.prompt-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
}

.prompt-text {
  font-size: 1.45rem;
  font-weight: 600;
  color: var(--text-main);
  line-height: 1.4;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.eval-interactive-area {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.75rem 2rem;
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

/* Choice Buttons */
.choice-options {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.tf-choice-options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.tf-choice-btn {
  justify-content: center;
  padding: 1.25rem 1rem;
  font-size: 1.1rem;
  font-weight: 600;
}

.choice-btn {
  background-color: var(--bg-card);
  border: 2px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1rem 1.25rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  text-align: left;
  font-size: 1rem;
  color: var(--text-main);
  transition: all 0.15s ease;
}

.choice-btn:hover:not(:disabled) {
  border-color: var(--primary);
  background-color: var(--primary-light);
}

.choice-btn.is-selected {
  border-color: var(--primary);
  background-color: var(--primary-light);
  font-weight: 600;
}

.choice-btn.is-correct {
  border-color: var(--success) !important;
  background-color: var(--success-bg) !important;
  color: var(--success) !important;
}

.choice-btn.is-wrong {
  border-color: var(--danger) !important;
  background-color: var(--danger-bg) !important;
  color: var(--danger) !important;
}

.choice-letter {
  background-color: var(--bg-surface-hover);
  border: 1px solid var(--border-color);
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.85rem;
  flex-shrink: 0;
}

.choice-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}

/* Text write-in */
.text-input-area {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.input-label {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-main);
}

.text-input-area input {
  font-size: 1.1rem;
  padding: 0.85rem 1rem;
}

/* Cloze */
.cloze-area {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.cloze-guide {
  font-size: 0.9rem;
  color: var(--text-muted);
}

.cloze-text-display {
  background-color: var(--bg-surface-hover);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1.25rem;
  font-size: 1.15rem;
  line-height: 1.7;
  color: var(--text-main);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.cloze-inputs-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.cloze-input-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.cloze-input-row input {
  min-width: 0;
  flex: 1;
}

.blank-pill {
  background-color: var(--primary-light);
  color: var(--primary-text);
  font-weight: 700;
  padding: 0.35rem 0.65rem;
  border-radius: var(--radius-md);
  font-size: 0.85rem;
}

/* Submit row */
.eval-submit-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 0.5rem;
}

.btn-submit-eval {
  min-width: 180px;
  padding: 0.75rem 1.5rem;
  font-size: 1rem;
}

.btn-submit-eval:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Result Banner */
.eval-result-banner {
  border-radius: var(--radius-md);
  padding: 1.25rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.banner-correct {
  background-color: var(--success-bg);
  border: 1px solid var(--success-border);
}

.banner-wrong {
  background-color: var(--danger-bg);
  border: 1px solid var(--danger-border);
}

.banner-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.banner-title-area {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}

.banner-correct .icon-result {
  color: var(--success);
}

.banner-wrong .icon-result {
  color: var(--danger);
}

.banner-title {
  font-size: 1.15rem;
  font-weight: 700;
}

.banner-correct .banner-title {
  color: var(--success);
}

.banner-wrong .banner-title {
  color: var(--danger);
}

.banner-score-delta {
  font-size: 0.875rem;
  color: var(--text-main);
  font-weight: 600;
}

.btn-next-card {
  padding: 0.65rem 1.25rem;
  border-radius: var(--radius-md);
}

.reveal-expected {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 0.85rem 1rem;
}

.reveal-label {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-muted);
  display: block;
  margin-bottom: 0.25rem;
}

.reveal-text {
  font-size: 1rem;
  font-weight: 600;
  color: var(--text-main);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.eval-empty {
  text-align: center;
  padding: 4rem 2rem;
  background-color: var(--bg-surface);
  border-radius: var(--radius-lg);
  border: 1px dashed var(--border-color);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  color: var(--text-muted);
}

@media (max-width: 640px) {
  .eval-deck-title {
    font-size: 1rem;
  }

  .eval-prompt-card,
  .eval-interactive-area {
    padding: 1.15rem;
  }

  .prompt-text {
    font-size: 1.18rem;
  }

  .tf-choice-options {
    gap: 0.65rem;
  }

  .tf-choice-btn {
    padding: 0.9rem 0.65rem;
    font-size: 1rem;
  }

  .choice-btn {
    padding: 0.85rem 0.95rem;
    gap: 0.75rem;
  }

  .cloze-text-display {
    padding: 0.95rem;
    font-size: 1rem;
  }

  .btn-submit-eval,
  .btn-next-card {
    width: 100%;
    min-width: 0;
  }

  .banner-header {
    flex-direction: column;
    align-items: stretch;
  }
}

@media (max-width: 380px) {
  .tf-choice-options {
    grid-template-columns: 1fr;
  }
}
</style>
