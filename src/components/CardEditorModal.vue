<script setup lang="ts">
import { ref, watch } from 'vue'
import { X, Plus, Edit2 } from 'lucide-vue-next'
import type { Card, Deck, TestType } from '../db'

const props = defineProps<{
  card?: Card | null
  decks: Deck[]
  defaultDeckId?: number
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'save', payload: {
    id?: number
    deckId: number
    front: string
    back: string
    score: number
    customTestType: TestType
  }): void
}>()

const selectedDeckId = ref<number>(props.defaultDeckId || (props.decks[0]?.id ?? 0))
const front = ref('')
const back = ref('')
const score = ref(0)
const customTestType = ref<TestType>('auto')
const error = ref('')

watch(() => props.card, (newCard) => {
  if (newCard) {
    selectedDeckId.value = newCard.deckId
    front.value = newCard.front
    back.value = newCard.back
    score.value = newCard.score
    customTestType.value = newCard.customTestType || 'auto'
  } else {
    selectedDeckId.value = props.defaultDeckId || (props.decks[0]?.id ?? 0)
    front.value = ''
    back.value = ''
    score.value = 0
    customTestType.value = 'auto'
  }
  error.value = ''
}, { immediate: true })

function handleSave() {
  if (!selectedDeckId.value) {
    error.value = 'Debes seleccionar un mazo.'
    return
  }
  if (!front.value.trim()) {
    error.value = 'El frente (concepto o pregunta) es obligatorio.'
    return
  }
  if (!back.value.trim()) {
    error.value = 'El reverso (descripción o respuesta) es obligatorio.'
    return
  }

  emit('save', {
    id: props.card?.id,
    deckId: selectedDeckId.value,
    front: front.value.trim(),
    back: back.value.trim(),
    score: Math.max(0, Math.min(100, Number(score.value) || 0)),
    customTestType: customTestType.value
  })
}
</script>

<template>
  <div class="modal-overlay" @click.self="emit('close')">
    <div class="modal-content">
      <div class="modal-header">
        <div class="modal-title-area">
          <Plus v-if="!card" :size="20" class="text-primary" />
          <Edit2 v-else :size="20" class="text-primary" />
          <h3 class="modal-title">{{ card ? 'Editar Tarjeta' : 'Crear Nueva Tarjeta' }}</h3>
        </div>
        <button class="btn-close" @click="emit('close')">
          <X :size="20" />
        </button>
      </div>

      <div class="modal-body">
        <!-- Deck Selection -->
        <div class="form-group">
          <label class="form-label">Mazo destino *</label>
          <select v-model="selectedDeckId">
            <option v-for="d in decks" :key="d.id" :value="d.id">
              {{ d.name }}
            </option>
          </select>
        </div>

        <!-- Front -->
        <div class="form-group">
          <label class="form-label">Frente: Concepto o Pregunta *</label>
          <textarea
            v-model="front"
            rows="3"
            placeholder="Ej. ¿Qué es un Closure en JavaScript?"
            autofocus
          ></textarea>
        </div>

        <!-- Back -->
        <div class="form-group">
          <label class="form-label">Reverso: Descripción o Respuesta *</label>
          <textarea
            v-model="back"
            rows="4"
            placeholder="Ej. Una función que conserva el acceso a su ámbito léxico externo incluso después de que la función externa haya finalizado."
          ></textarea>
        </div>

        <!-- Options: Test Type & Initial Score -->
        <div class="form-row-two">
          <div class="form-group">
            <label class="form-label">Tipo de evaluación</label>
            <select v-model="customTestType">
              <option value="auto">Automático e inteligente</option>
              <option value="multiple_choice">Opción múltiple</option>
              <option value="text">Escribir respuesta</option>
              <option value="cloze">Completar lo restante</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Puntuación inicial (0 - 100)</label>
            <div class="score-input-container">
              <input
                v-model.number="score"
                type="number"
                min="0"
                max="100"
              />
            </div>
          </div>
        </div>

        <span v-if="error" class="form-error">{{ error }}</span>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" @click="emit('close')">
          Cancelar
        </button>
        <button class="btn-primary" @click="handleSave">
          {{ card ? 'Guardar Cambios' : 'Crear Tarjeta' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-header {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.modal-title-area {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.modal-title {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--text-main);
}

.text-primary {
  color: var(--primary);
}

.btn-close {
  color: var(--text-muted);
  padding: 0.25rem;
  border-radius: var(--radius-sm);
}

.btn-close:hover {
  color: var(--text-main);
  background-color: var(--bg-surface-hover);
}

.modal-body {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  overflow-y: auto;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.form-row-two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.form-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-main);
}

.score-input-container {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.form-error {
  font-size: 0.85rem;
  color: var(--danger);
  font-weight: 500;
}

.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid var(--border-color);
  background-color: var(--bg-surface-hover);
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

@media (max-width: 640px) {
  .form-row-two {
    grid-template-columns: 1fr;
  }
}
</style>
