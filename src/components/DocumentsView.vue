<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { Upload, FileText, Search, Trash2, Edit2, Check, X } from 'lucide-vue-next'
import type { MarkdownDocument } from '../db'
import MarkdownViewer from './MarkdownViewer.vue'

const props = defineProps<{
  documents: MarkdownDocument[]
}>()

const emit = defineEmits<{
  (e: 'import-files', files: Array<{ title: string; filename: string; content: string }>): void
  (e: 'rename-doc', payload: { id: number; title: string }): void
  (e: 'delete-doc', id: number): void
}>()

const searchQuery = ref('')
const selectedDocId = ref<number | null>(props.documents[0]?.id ?? null)
const isDragging = ref(false)
const importFeedback = ref('')

// Inline rename state
const renamingId = ref<number | null>(null)
const renameDraft = ref('')

const filteredDocuments = computed(() => {
  const sorted = [...props.documents].sort((a, b) => b.updatedAt - a.updatedAt)
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return sorted
  return sorted.filter(
    d => d.title.toLowerCase().includes(q) || d.filename.toLowerCase().includes(q) || d.content.toLowerCase().includes(q)
  )
})

const activeDocument = computed(() => {
  if (selectedDocId.value !== null) {
    const found = props.documents.find(d => d.id === selectedDocId.value)
    if (found) return found
  }
  return filteredDocuments.value[0] ?? null
})

watch(
  () => props.documents.length,
  (newLen, oldLen) => {
    if (newLen > oldLen) {
      // Select most recently added document
      const newest = [...props.documents].sort((a, b) => b.createdAt - a.createdAt)[0]
      if (newest?.id) selectedDocId.value = newest.id
    } else if (newLen === 0) {
      selectedDocId.value = null
    }
  }
)

async function processFileList(fileList: FileList | null) {
  if (!fileList || fileList.length === 0) return
  importFeedback.value = ''

  const mdFiles = Array.from(fileList).filter(f => {
    const name = f.name.toLowerCase()
    return name.endsWith('.md') || name.endsWith('.markdown') || name.endsWith('.txt')
  })

  if (mdFiles.length === 0) {
    importFeedback.value = 'Selecciona archivos con extensión .md o .markdown.'
    return
  }

  const parsed: Array<{ title: string; filename: string; content: string }> = []
  for (const file of mdFiles) {
    const content = await file.text()
    const title = file.name.replace(/\.(md|markdown|txt)$/i, '')
    parsed.push({
      title,
      filename: file.name,
      content
    })
  }

  emit('import-files', parsed)
  importFeedback.value =
    parsed.length === 1
      ? `Documento "${parsed[0].title}" importado.`
      : `${parsed.length} documentos importados.`
}

function handleFileInput(e: Event) {
  const input = e.target as HTMLInputElement
  processFileList(input.files)
  input.value = ''
}

function handleDrop(e: DragEvent) {
  isDragging.value = false
  processFileList(e.dataTransfer?.files ?? null)
}

function startRename(doc: MarkdownDocument) {
  renamingId.value = doc.id ?? null
  renameDraft.value = doc.title
}

function confirmRename(id: number) {
  const clean = renameDraft.value.trim()
  if (clean) {
    emit('rename-doc', { id, title: clean })
  }
  renamingId.value = null
}

function cancelRename() {
  renamingId.value = null
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}
</script>

<template>
  <div class="documents-view">
    <div class="docs-header">
      <div>
        <h1 class="page-title">Documentos Markdown</h1>
        <p class="page-subtitle">
          Importa archivos <code>.md</code> y léelos sin conexión con tablas, código resaltado, fórmulas KaTeX y diagramas Mermaid.
        </p>
      </div>

      <label class="btn-primary upload-trigger">
        <Upload :size="18" />
        <span>Importar .md</span>
        <input
          type="file"
          accept=".md,.markdown,.txt"
          multiple
          class="hidden-file-input"
          @change="handleFileInput"
        />
      </label>
    </div>

    <div v-if="importFeedback" class="feedback-banner">
      <span>{{ importFeedback }}</span>
      <button class="btn-close-banner" @click="importFeedback = ''">
        <X :size="16" />
      </button>
    </div>

    <!-- Empty State / Dropzone -->
    <div
      v-if="documents.length === 0"
      class="empty-dropzone"
      :class="{ dragging: isDragging }"
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <FileText :size="44" class="empty-icon" />
      <h3>Aún no tienes documentos Markdown</h3>
      <p>Arrastra uno o varios archivos <strong>.md</strong> aquí o haz clic en el botón para importarlos.</p>
      <label class="btn-primary upload-trigger" style="margin-top: 1rem;">
        <Upload :size="18" />
        <span>Seleccionar archivos .md</span>
        <input
          type="file"
          accept=".md,.markdown,.txt"
          multiple
          class="hidden-file-input"
          @change="handleFileInput"
        />
      </label>
    </div>

    <!-- Main Split Layout -->
    <div
      v-else
      class="docs-layout"
      :class="{ dragging: isDragging }"
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <!-- Sidebar -->
      <aside class="docs-sidebar">
        <div class="search-box">
          <Search :size="16" class="search-icon" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Buscar documento..."
          />
        </div>

        <div class="docs-list">
          <div
            v-for="doc in filteredDocuments"
            :key="doc.id"
            class="doc-item"
            :class="{ active: activeDocument?.id === doc.id }"
            @click="selectedDocId = doc.id!"
          >
            <div class="doc-item-main">
              <FileText :size="17" class="doc-icon" />

              <div v-if="renamingId === doc.id" class="rename-row" @click.stop>
                <input
                  v-model="renameDraft"
                  type="text"
                  class="rename-input"
                  autofocus
                  @keydown.enter="confirmRename(doc.id!)"
                  @keydown.esc="cancelRename"
                />
                <button class="btn-icon-mini text-success" @click="confirmRename(doc.id!)" title="Guardar">
                  <Check :size="15" />
                </button>
                <button class="btn-icon-mini" @click="cancelRename" title="Cancelar">
                  <X :size="15" />
                </button>
              </div>

              <div v-else class="doc-item-text">
                <span class="doc-title">{{ doc.title }}</span>
                <span class="doc-meta">{{ formatDate(doc.updatedAt) }}</span>
              </div>
            </div>

            <div v-if="renamingId !== doc.id" class="doc-item-actions" @click.stop>
              <button class="btn-icon-mini" @click="startRename(doc)" title="Renombrar">
                <Edit2 :size="14" />
              </button>
              <button class="btn-icon-mini btn-danger-mini" @click="emit('delete-doc', doc.id!)" title="Eliminar">
                <Trash2 :size="14" />
              </button>
            </div>
          </div>

          <p v-if="filteredDocuments.length === 0" class="no-results">
            Sin coincidencias para "{{ searchQuery }}".
          </p>
        </div>
      </aside>

      <!-- Reader Pane -->
      <section class="docs-reader">
        <template v-if="activeDocument">
          <div class="reader-topbar">
            <div>
              <h2 class="reader-title">{{ activeDocument.title }}</h2>
              <span class="reader-filename">{{ activeDocument.filename }} • {{ formatDate(activeDocument.updatedAt) }}</span>
            </div>
          </div>

          <div class="reader-content">
            <MarkdownViewer :content="activeDocument.content" />
          </div>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
.documents-view {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-width: 0;
  width: 100%;
}

.docs-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  flex-wrap: wrap;
}

.page-title {
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--text-main);
}

.page-subtitle {
  color: var(--text-muted);
  font-size: 0.925rem;
  margin-top: 0.25rem;
}

.upload-trigger {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}

.hidden-file-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
  width: 100%;
  height: 100%;
}

.feedback-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.65rem 1rem;
  border-radius: var(--radius-md);
  background-color: var(--primary-light);
  color: var(--primary-text);
  border: 1px solid var(--border-color);
  font-size: 0.9rem;
}

.btn-close-banner {
  color: inherit;
  padding: 0.2rem;
}

.empty-dropzone {
  background-color: var(--bg-surface);
  border: 2px dashed var(--border-color);
  border-radius: var(--radius-lg);
  padding: 3.5rem 1.5rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  color: var(--text-muted);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.empty-dropzone.dragging,
.docs-layout.dragging {
  outline: 2px dashed var(--primary);
  outline-offset: 4px;
}

.empty-icon {
  color: var(--primary);
  margin-bottom: 0.25rem;
}

.empty-dropzone h3 {
  color: var(--text-main);
  font-size: 1.2rem;
}

.docs-layout {
  display: grid;
  grid-template-columns: 290px minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
  width: 100%;
  min-width: 0;
}

.docs-sidebar {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  position: sticky;
  top: 5rem;
  max-height: calc(100vh - 7rem);
  min-width: 0;
  width: 100%;
}

.search-box {
  position: relative;
}

.search-icon {
  position: absolute;
  left: 0.7rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
}

.search-box input {
  padding-left: 2.15rem;
  font-size: 0.875rem;
}

.docs-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  overflow-y: auto;
}

.doc-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem 0.75rem;
  border-radius: var(--radius-md);
  cursor: pointer;
  border: 1px solid transparent;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.doc-item:hover {
  background-color: var(--bg-surface-hover);
}

.doc-item.active {
  background-color: var(--primary-light);
  border-color: var(--primary);
}

.doc-item-main {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
  flex: 1;
}

.doc-icon {
  color: var(--primary);
  flex-shrink: 0;
}

.doc-item-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.doc-title {
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.doc-meta {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.doc-item-actions {
  display: flex;
  gap: 0.15rem;
  flex-shrink: 0;
}

.btn-icon-mini {
  color: var(--text-muted);
  padding: 0.25rem;
  border-radius: var(--radius-sm);
}

.btn-icon-mini:hover {
  background-color: var(--bg-surface);
  color: var(--text-main);
}

.btn-danger-mini:hover {
  background-color: var(--danger-bg);
  color: var(--danger);
}

.text-success {
  color: var(--success);
}

.rename-row {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex: 1;
  min-width: 0;
}

.rename-input {
  padding: 0.25rem 0.45rem;
  font-size: 0.85rem;
  min-width: 0;
  flex: 1;
}

.no-results {
  text-align: center;
  font-size: 0.85rem;
  color: var(--text-muted);
  padding: 1rem 0.5rem;
}

.docs-reader {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
}

.reader-topbar {
  padding: 1.15rem 1.5rem;
  border-bottom: 1px solid var(--border-color);
  background-color: var(--bg-surface-hover);
}

.reader-topbar > div {
  min-width: 0;
}

.reader-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--text-main);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.reader-filename {
  display: block;
  font-size: 0.8rem;
  color: var(--text-muted);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.reader-content {
  padding: 1.75rem 2rem;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-x: hidden;
}

@media (max-width: 860px) {
  .docs-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .docs-sidebar {
    position: static;
    max-height: 260px;
  }

  .reader-content {
    padding: 1.25rem;
  }
}

@media (max-width: 640px) {
  .docs-header {
    gap: 0.75rem;
  }

  .page-title {
    font-size: 1.35rem;
  }

  .upload-trigger {
    width: 100%;
    justify-content: center;
  }

  .docs-sidebar {
    padding: 0.85rem;
    max-height: 240px;
  }

  .reader-topbar {
    padding: 0.9rem 1rem;
  }

  .reader-title {
    font-size: 1.1rem;
  }

  .reader-content {
    padding: 1rem;
  }
}
</style>
