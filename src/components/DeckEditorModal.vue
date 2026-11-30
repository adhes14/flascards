<script setup lang="ts">
import { ref, watch } from 'vue'
import { X, FolderPlus, Edit2 } from 'lucide-vue-next'
import type { Deck } from '../db'

const props = defineProps<{
  deck?: Deck | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'save', payload: { id?: number; name: string; description?: string }): void
}>()

const name = ref(props.deck?.name || '')
const description = ref(props.deck?.description || '')
const error = ref('')

watch(() => props.deck, (newDeck) => {
  if (newDeck) {
    name.value = newDeck.name
    description.value = newDeck.description || ''
  } else {
    name.value = ''
    description.value = ''
  }
  error.value = ''
}, { immediate: true })

function handleSave() {
  if (!name.value.trim()) {
    error.value = 'El nombre del mazo es obligatorio.'
    return
  }

  emit('save', {
    id: props.deck?.id,
    name: name.value.trim(),
    description: description.value.trim() || undefined
  })
}
</script>

<template>
  <div class="modal-overlay" @click.self="emit('close')">
    <div class="modal-content">
      <div class="modal-header">
        <div class="modal-title-area">
          <FolderPlus v-if="!deck" :size="20" class="text-primary" />
          <Edit2 v-else :size="20" class="text-primary" />
          <h3 class="modal-title">{{ deck ? 'Editar Mazo' : 'Crear Nuevo Mazo' }}</h3>
        </div>
        <button class="btn-close" @click="emit('close')">
          <X :size="20" />
        </button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Nombre del mazo *</label>
          <input
            v-model="name"
            type="text"
            placeholder="Ej. Vocabulario en Inglés, Historia del Arte..."
            autofocus
            @keydown.enter="handleSave"
          />
          <span v-if="error" class="form-error">{{ error }}</span>
        </div>

        <div class="form-group">
          <label class="form-label">Descripción (opcional)</label>
          <textarea
            v-model="description"
            rows="3"
            placeholder="Añade detalles o el objetivo de este mazo..."
          ></textarea>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" @click="emit('close')">
          Cancelar
        </button>
        <button class="btn-primary" @click="handleSave">
          {{ deck ? 'Guardar Cambios' : 'Crear Mazo' }}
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

.form-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-main);
}

.form-error {
  font-size: 0.8rem;
  color: var(--danger);
  margin-top: 0.2rem;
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

  .modal-footer {
    flex-wrap: wrap;
  }

  .modal-footer button {
    flex: 1;
  }
}
</style>
