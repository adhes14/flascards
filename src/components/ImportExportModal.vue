<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { X, Upload, Download, FileSpreadsheet, FileJson, Check, AlertCircle, Loader2 } from 'lucide-vue-next'
import type { Deck, Card } from '../db'
import { parseCSV, parseJSON, exportDeckToCSV, exportToJSON, downloadFile, type ParsedCardItem } from '../core/io'

const props = defineProps<{
  decks: Deck[]
  allCards: Card[]
  isImporting?: boolean
  externalError?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'clear-error'): void
  (e: 'imported-cards', payload: {
    deckName: string
    deckId?: number
    cards: ParsedCardItem[]
  }): void
  (e: 'imported-json', payload: ReturnType<typeof parseJSON>): void
}>()

const activeTab = ref<'import' | 'export'>('import')

// Import state
const importMode = ref<'existing-deck' | 'new-deck'>(props.decks.length > 0 ? 'existing-deck' : 'new-deck')
const targetDeckId = ref<number>(props.decks[0]?.id ?? 0)
const newDeckName = ref('')
const selectedFileName = ref('')
const isParsingFile = ref(false)
const previewCards = ref<ParsedCardItem[]>([])
const importFormat = ref<'csv' | 'json' | null>(null)
const jsonPayload = ref<ReturnType<typeof parseJSON> | null>(null)
const importError = ref('')
const importSuccess = ref('')

const displayedError = computed(() => importError.value || props.externalError || '')
const isBusy = computed(() => Boolean(props.isImporting || isParsingFile.value))

watch(
  () => props.decks,
  (newDecks) => {
    if (newDecks.length === 0) {
      importMode.value = 'new-deck'
      targetDeckId.value = 0
    } else if (!newDecks.some(d => d.id === targetDeckId.value)) {
      targetDeckId.value = newDecks[0]?.id ?? 0
    }
  }
)

// Export state
const exportScope = ref<number | 'all'>('all')

async function handleFileUpload(e: Event) {
  emit('clear-error')
  importError.value = ''
  importSuccess.value = ''
  previewCards.value = []
  jsonPayload.value = null
  importFormat.value = null

  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  selectedFileName.value = file.name
  isParsingFile.value = true

  try {
    const text = await file.text()
    const lowerName = file.name.toLowerCase()

    if (lowerName.endsWith('.json')) {
      importFormat.value = 'json'
      const parsed = parseJSON(text)
      jsonPayload.value = parsed
      const totalInJson = parsed.decks.reduce((sum, d) => sum + d.cards.length, 0)
      importSuccess.value = `Archivo JSON válido: ${parsed.decks.length} mazos y ${totalInJson} tarjetas detectadas.`
    } else {
      importFormat.value = 'csv'
      const parsed = parseCSV(text)
      if (parsed.length === 0) {
        throw new Error('No se detectaron filas válidas de tarjetas en el archivo CSV.')
      }
      previewCards.value = parsed
      const mcCount = parsed.filter(c => c.customTestType === 'multiple_choice').length
      const tfCount = parsed.filter(c => c.customTestType === 'true_false').length
      const breakdownParts = [
        mcCount > 0 ? `${mcCount} de opción múltiple` : '',
        tfCount > 0 ? `${tfCount} de F/V` : ''
      ].filter(Boolean)
      const breakdown = breakdownParts.length > 0 ? ` (${breakdownParts.join(', ')})` : ''
      importSuccess.value = `${parsed.length} tarjetas detectadas en el archivo${breakdown}.`
      if (!newDeckName.value) {
        newDeckName.value = file.name.replace(/\.[^/.]+$/, '')
      }
    }
  } catch (err: any) {
    importFormat.value = null
    importError.value = err?.message || 'Error al procesar el archivo.'
  } finally {
    isParsingFile.value = false
    target.value = ''
  }
}

function confirmImport() {
  if (isBusy.value) return
  emit('clear-error')
  importError.value = ''

  if (importFormat.value === 'json' && jsonPayload.value) {
    emit('imported-json', jsonPayload.value)
    return
  }

  if (previewCards.value.length === 0) return

  if (importMode.value === 'new-deck' || props.decks.length === 0) {
    if (!newDeckName.value.trim()) {
      importError.value = 'Por favor ingresa un nombre para el nuevo mazo.'
      return
    }
    emit('imported-cards', {
      deckName: newDeckName.value.trim(),
      cards: previewCards.value
    })
  } else {
    const selected = props.decks.find(d => d.id === targetDeckId.value)
    emit('imported-cards', {
      deckName: selected?.name || 'Mazo',
      deckId: targetDeckId.value,
      cards: previewCards.value
    })
  }
}

function handleExportCSV() {
  let cardsToExport: Card[] = []
  let filename = 'flashcards_export.csv'

  if (exportScope.value === 'all') {
    cardsToExport = props.allCards
    filename = 'todas_las_flashcards.csv'
  } else {
    const deck = props.decks.find(d => d.id === exportScope.value)
    cardsToExport = props.allCards.filter(c => c.deckId === exportScope.value)
    filename = `${deck?.name.replace(/\s+/g, '_') || 'mazo'}_flashcards.csv`
  }

  const csv = exportDeckToCSV(cardsToExport)
  downloadFile(filename, csv, 'text/csv;charset=utf-8;')
}

function handleExportJSON() {
  let exportData: Array<{ deck: Deck; cards: Card[] }> = []

  if (exportScope.value === 'all') {
    exportData = props.decks.map(deck => ({
      deck,
      cards: props.allCards.filter(c => c.deckId === deck.id)
    }))
  } else {
    const deck = props.decks.find(d => d.id === exportScope.value)
    if (deck) {
      exportData = [{
        deck,
        cards: props.allCards.filter(c => c.deckId === deck.id)
      }]
    }
  }

  const jsonStr = exportToJSON(exportData)
  const filename = exportScope.value === 'all'
    ? 'flashcards_respaldo_completo.json'
    : `flashcards_${props.decks.find(d => d.id === exportScope.value)?.name.replace(/\s+/g, '_')}.json`

  downloadFile(filename, jsonStr, 'application/json;charset=utf-8;')
}
</script>

<template>
  <div class="modal-overlay" @click.self="!isBusy && emit('close')">
    <div class="modal-content modal-large">
      <div class="modal-header">
        <div class="tab-buttons">
          <button
            class="tab-btn"
            :class="{ active: activeTab === 'import' }"
            :disabled="isBusy"
            @click="activeTab = 'import'"
          >
            <Upload :size="18" />
            <span>Importar</span>
          </button>

          <button
            class="tab-btn"
            :class="{ active: activeTab === 'export' }"
            :disabled="isBusy"
            @click="activeTab = 'export'"
          >
            <Download :size="18" />
            <span>Exportar</span>
          </button>
        </div>

        <button class="btn-close" :disabled="isBusy" @click="emit('close')">
          <X :size="20" />
        </button>
      </div>

      <div class="modal-body">
        <!-- 1. IMPORT TAB -->
        <div v-if="activeTab === 'import'" class="tab-pane">
          <div class="file-drop-zone" :class="{ 'is-disabled': isBusy }">
            <Loader2 v-if="isParsingFile" :size="32" class="upload-icon spin" />
            <Upload v-else :size="32" class="upload-icon" />
            <p class="drop-title">
              <template v-if="isParsingFile">Leyendo archivo...</template>
              <template v-else-if="selectedFileName">Archivo: <strong>{{ selectedFileName }}</strong></template>
              <template v-else>Selecciona un archivo <strong>CSV</strong>, <strong>TSV</strong> o <strong>JSON</strong></template>
            </p>
            <p class="drop-subtitle">Formato CSV: Frente, Reverso, [Puntuación], [Tipo], [Opciones separadas por |]</p>
            <input
              type="file"
              accept=".csv,.tsv,.txt,.json"
              class="file-input"
              :disabled="isBusy"
              @change="handleFileUpload"
            />
          </div>

          <div v-if="displayedError" class="status-msg error-msg" role="alert">
            <AlertCircle :size="18" />
            <span>{{ displayedError }}</span>
          </div>

          <div v-if="importSuccess" class="status-msg success-msg">
            <Check :size="18" />
            <span>{{ importSuccess }}</span>
          </div>

          <!-- If CSV, choose target deck -->
          <div v-if="importFormat === 'csv' && previewCards.length > 0" class="import-options">
            <div class="form-group">
              <label class="form-label">¿Dónde deseas agregar estas tarjetas?</label>
              <div class="radio-row">
                <label v-if="decks.length > 0" class="radio-label">
                  <input v-model="importMode" type="radio" value="existing-deck" />
                  <span>A un mazo existente</span>
                </label>
                <label class="radio-label">
                  <input v-model="importMode" type="radio" value="new-deck" />
                  <span>Crear un nuevo mazo</span>
                </label>
              </div>
            </div>

            <div v-if="importMode === 'existing-deck' && decks.length > 0" class="form-group">
              <label class="form-label">Selecciona el mazo:</label>
              <select v-model="targetDeckId">
                <option v-for="d in decks" :key="d.id" :value="d.id">
                  {{ d.name }}
                </option>
              </select>
            </div>

            <div v-else class="form-group">
              <label class="form-label">Nombre del nuevo mazo:</label>
              <input v-model="newDeckName" type="text" placeholder="Ej. Vocabulario importado" />
            </div>

            <!-- Preview cards -->
            <div class="preview-box">
              <span class="preview-title">Vista previa (primeras 3 tarjetas):</span>
              <div v-for="(card, i) in previewCards.slice(0, 3)" :key="i" class="preview-card-item">
                <div><strong>P:</strong> {{ card.front }}</div>
                <div class="text-muted"><strong>R:</strong> {{ card.back }}</div>
                <div class="preview-meta">
                  <span class="preview-type-pill">Tipo: {{ card.customTestType || 'auto' }}</span>
                  <span v-if="card.options?.length" class="preview-options-pill">
                    Opciones: {{ card.options.join(' | ') }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. EXPORT TAB -->
        <div v-else class="tab-pane">
          <div class="form-group">
            <label class="form-label">Selecciona qué deseas exportar:</label>
            <select v-model="exportScope">
              <option value="all">Colección completa (Todos los mazos y tarjetas)</option>
              <option v-for="d in decks" :key="d.id" :value="d.id">
                Mazo: {{ d.name }}
              </option>
            </select>
          </div>

          <div class="export-options-grid">
            <div class="export-card" @click="handleExportCSV">
              <div class="export-icon csv-icon">
                <FileSpreadsheet :size="28" />
              </div>
              <div class="export-info">
                <h4>Exportar como CSV</h4>
                <p>Ideal para ver o editar en Microsoft Excel, Google Sheets o importar en otros programas.</p>
              </div>
              <button class="btn-secondary btn-export-action">
                <Download :size="16" />
                <span>Descargar CSV</span>
              </button>
            </div>

            <div class="export-card" @click="handleExportJSON">
              <div class="export-icon json-icon">
                <FileJson :size="28" />
              </div>
              <div class="export-info">
                <h4>Exportar como JSON</h4>
                <p>Respaldo completo que conserva metadatos, nombres de mazos y puntuaciones actuales.</p>
              </div>
              <button class="btn-primary btn-export-action">
                <Download :size="16" />
                <span>Descargar JSON</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" :disabled="isBusy" @click="emit('close')">
          Cerrar
        </button>

        <button
          v-if="activeTab === 'import'"
          class="btn-primary"
          :disabled="(previewCards.length === 0 && !jsonPayload) || isBusy"
          @click="confirmImport"
        >
          <Loader2 v-if="isImporting" :size="16" class="spin" />
          <span>{{ isImporting ? 'Importando...' : 'Confirmar e Importar' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-large {
  max-width: 680px;
}

.modal-header {
  padding: 0.85rem 1.5rem;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tab-buttons {
  display: flex;
  gap: 0.5rem;
}

.tab-btn {
  padding: 0.5rem 1rem;
  border-radius: var(--radius-md);
  font-size: 0.95rem;
  color: var(--text-muted);
}

.tab-btn.active {
  background-color: var(--primary-light);
  color: var(--primary-text);
  font-weight: 600;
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
  overflow-y: auto;
}

.file-drop-zone {
  position: relative;
  border: 2px dashed var(--border-color);
  border-radius: var(--radius-lg);
  padding: 2.5rem 1.5rem;
  text-align: center;
  background-color: var(--bg-surface-hover);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.file-drop-zone:hover {
  border-color: var(--primary);
}

.file-drop-zone.is-disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spin {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.upload-icon {
  color: var(--primary);
  margin-bottom: 0.5rem;
}

.drop-title {
  font-weight: 600;
  color: var(--text-main);
  font-size: 1rem;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.drop-subtitle {
  font-size: 0.825rem;
  color: var(--text-muted);
  margin-top: 0.25rem;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.file-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.status-msg {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-radius: var(--radius-md);
  font-size: 0.9rem;
  margin-top: 1rem;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.error-msg {
  background-color: var(--danger-bg);
  color: var(--danger);
  border: 1px solid var(--danger-border);
}

.success-msg {
  background-color: var(--success-bg);
  color: var(--success);
  border: 1px solid var(--success-border);
}

.import-options {
  margin-top: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.radio-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.25rem;
  margin-top: 0.25rem;
}

.radio-label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.9rem;
  cursor: pointer;
}

.radio-label input {
  width: auto;
}

.preview-box {
  background-color: var(--bg-surface-hover);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 0.85rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  font-size: 0.85rem;
}

.preview-title {
  font-weight: 700;
  color: var(--text-muted);
}

.preview-card-item {
  border-bottom: 1px solid var(--border-color);
  padding-bottom: 0.4rem;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.preview-card-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.preview-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.3rem;
}

.preview-type-pill,
.preview-options-pill {
  font-size: 0.75rem;
  padding: 0.1rem 0.45rem;
  border-radius: var(--radius-sm);
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
  color: var(--text-muted);
  max-width: 100%;
  overflow-wrap: anywhere;
}

/* Export Tab */
.export-options-grid {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-top: 1.25rem;
}

.export-card {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.25rem;
  background-color: var(--bg-card);
  display: flex;
  align-items: center;
  gap: 1.25rem;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease;
}

.export-card:hover {
  border-color: var(--primary);
  transform: translateY(-1px);
}

.export-icon {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.csv-icon {
  background-color: #ecfdf5;
  color: #059669;
}

.json-icon {
  background-color: #eff6ff;
  color: #2563eb;
}

.export-info {
  flex: 1;
  min-width: 0;
}

.export-info h4 {
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--text-main);
}

.export-info p {
  font-size: 0.85rem;
  color: var(--text-muted);
  margin-top: 0.2rem;
}

.btn-export-action {
  flex-shrink: 0;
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

  .file-drop-zone {
    padding: 1.5rem 1rem;
  }

  .export-card {
    flex-direction: column;
    align-items: stretch;
    gap: 0.85rem;
    padding: 1rem;
  }

  .btn-export-action {
    width: 100%;
  }

  .modal-footer {
    flex-wrap: wrap;
  }

  .modal-footer button {
    flex: 1;
  }
}
</style>
