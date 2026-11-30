<script setup lang="ts">
import { ref, watch } from 'vue'
import { X, Plus, Edit2, Trash2 } from 'lucide-vue-next'
import type { Card, Deck, TestType } from '../db'
import { normalizeTrueFalseAnswer } from '../core/evaluator'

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
    options?: string[]
  }): void
}>()

const selectedDeckId = ref<number>(props.defaultDeckId || (props.decks[0]?.id ?? 0))
const front = ref('')
const back = ref('')
const score = ref(0)
const customTestType = ref<TestType>('auto')
const customOptions = ref<string[]>([])
const error = ref('')

watch(() => props.card, (newCard) => {
  if (newCard) {
    selectedDeckId.value = newCard.deckId
    front.value = newCard.front
    back.value = newCard.back
    score.value = newCard.score
    customTestType.value = newCard.customTestType || 'auto'
    customOptions.value = newCard.options ? [...newCard.options] : []
  } else {
    selectedDeckId.value = props.defaultDeckId || (props.decks[0]?.id ?? 0)
    front.value = ''
    back.value = ''
    score.value = 0
    customTestType.value = 'auto'
    customOptions.value = []
  }
  error.value = ''
}, { immediate: true })

watch(customTestType, (newType) => {
  if (newType === 'true_false') {
    const trimmed = back.value.trim()
    if (trimmed !== 'Verdadero' && trimmed !== 'Falso') {
      back.value = trimmed ? normalizeTrueFalseAnswer(trimmed) : 'Verdadero'
    }
  }
})

function addOptionField() {
  customOptions.value.push('')
}

function removeOptionField(idx: number) {
  customOptions.value.splice(idx, 1)
}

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

  const finalBack =
    customTestType.value === 'true_false'
      ? normalizeTrueFalseAnswer(back.value)
      : back.value.trim()

  const cleanedOptions =
    customTestType.value === 'multiple_choice'
      ? customOptions.value.map(o => o.trim()).filter(Boolean)
      : undefined

  emit('save', {
    id: props.card?.id,
    deckId: selectedDeckId.value,
    front: front.value.trim(),
    back: finalBack,
    score: Math.max(0, Math.min(100, Number(score.value) || 0)),
    customTestType: customTestType.value,
    options: cleanedOptions && cleanedOptions.length > 0 ? cleanedOptions : undefined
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
          <label class="form-label">
            {{ customTestType === 'true_false' ? 'Respuesta correcta (Falso / Verdadero) *' : 'Reverso: Descripción o Respuesta *' }}
          </label>
          <div v-if="customTestType === 'true_false'" class="tf-toggle-row">
            <button
              type="button"
              class="tf-toggle-btn"
              :class="{ active: back === 'Verdadero' }"
              @click="back = 'Verdadero'"
            >
              Verdadero
            </button>
            <button
              type="button"
              class="tf-toggle-btn"
              :class="{ active: back === 'Falso' }"
              @click="back = 'Falso'"
            >
              Falso
            </button>
          </div>
          <textarea
            v-else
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
              <option value="true_false">Falso / Verdadero</option>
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

        <!-- Explicit Multiple Choice Options -->
        <div v-if="customTestType === 'multiple_choice'" class="form-group options-section">
          <div class="options-header">
            <label class="form-label">Opciones personalizadas (opcional)</label>
            <button type="button" class="btn-add-option" @click="addOptionField">
              <Plus :size="15" />
              <span>Agregar opción</span>
            </button>
          </div>
          <p class="options-hint">
            La respuesta del reverso se incluirá automáticamente si no está en la lista. Si se deja vacío, se tomarán distractores de otras tarjetas del mazo.
          </p>

          <div v-if="customOptions.length > 0" class="options-list">
            <div v-for="(_, idx) in customOptions" :key="idx" class="option-row">
              <input
                v-model="customOptions[idx]"
                type="text"
                :placeholder="`Opción ${idx + 1}`"
              />
              <button
                type="button"
                class="btn-remove-option"
                @click="removeOptionField(idx)"
                title="Eliminar opción"
              >
                <Trash2 :size="16" />
              </button>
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

.tf-toggle-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.tf-toggle-btn {
  padding: 0.7rem 1rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background-color: var(--bg-surface);
  color: var(--text-main);
  font-weight: 600;
}

.tf-toggle-btn:hover {
  border-color: var(--primary);
}

.tf-toggle-btn.active {
  background-color: var(--primary-light);
  border-color: var(--primary);
  color: var(--primary-text);
}

.options-section {
  background-color: var(--bg-surface-hover);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 0.9rem 1rem;
}

.options-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.btn-add-option {
  font-size: 0.825rem;
  color: var(--primary);
  padding: 0.25rem 0.55rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--primary);
}

.btn-add-option:hover {
  background-color: var(--primary-light);
}

.options-hint {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-bottom: 0.4rem;
}

.options-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.option-row {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.option-row input {
  min-width: 0;
  flex: 1;
}

.btn-remove-option {
  color: var(--text-muted);
  padding: 0.45rem;
  border-radius: var(--radius-sm);
  flex-shrink: 0;
}

.btn-remove-option:hover {
  background-color: var(--danger-bg);
  color: var(--danger);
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
  .modal-header,
  .modal-body,
  .modal-footer {
    padding: 1rem;
  }

  .form-row-two {
    grid-template-columns: 1fr;
  }

  .modal-footer {
    flex-wrap: wrap;
  }

  .modal-footer button {
    flex: 1;
  }
}
</style>
