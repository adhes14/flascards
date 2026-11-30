<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import {
  Upload,
  FileText,
  Search,
  Trash2,
  Edit2,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  ArrowUp
} from 'lucide-vue-next'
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

// Mobile navigation & scroll-to-top state
const isMobileDrawerOpen = ref(false)
const showScrollTop = ref(false)

// In-document search state (case-insensitive)
const docSearchQuery = ref('')
const docMatchCount = ref(0)
const docActiveMatchIndex = ref(0)
const isMobileSearchOpen = ref(false)
const docSearchInputRef = ref<HTMLInputElement | null>(null)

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
      isMobileDrawerOpen.value = false
    }
  }
)

watch(
  () => activeDocument.value?.id,
  () => {
    docActiveMatchIndex.value = 0
  }
)

function selectDocument(id: number) {
  selectedDocId.value = id
  isMobileDrawerOpen.value = false
  if (typeof window !== 'undefined' && window.innerWidth <= 860) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function handleSearchMatchesChange(count: number) {
  docMatchCount.value = count
  if (count === 0) {
    docActiveMatchIndex.value = 0
  } else if (docActiveMatchIndex.value >= count) {
    docActiveMatchIndex.value = 0
  }
}

function goToNextMatch() {
  if (docMatchCount.value === 0) return
  docActiveMatchIndex.value = (docActiveMatchIndex.value + 1) % docMatchCount.value
}

function goToPrevMatch() {
  if (docMatchCount.value === 0) return
  docActiveMatchIndex.value = (docActiveMatchIndex.value - 1 + docMatchCount.value) % docMatchCount.value
}

function clearDocSearch() {
  docSearchQuery.value = ''
  docMatchCount.value = 0
  docActiveMatchIndex.value = 0
}

function handleDocSearchKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    e.preventDefault()
    if (e.shiftKey) {
      goToPrevMatch()
    } else {
      goToNextMatch()
    }
  } else if (e.key === 'Escape') {
    clearDocSearch()
    isMobileSearchOpen.value = false
  }
}

async function toggleMobileSearch() {
  isMobileSearchOpen.value = !isMobileSearchOpen.value
  if (isMobileSearchOpen.value) {
    await nextTick()
    docSearchInputRef.value?.focus()
  }
}

function handleWindowScroll() {
  showScrollTop.value = window.scrollY > 300
}

function handleGlobalKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && isMobileDrawerOpen.value) {
    isMobileDrawerOpen.value = false
  }
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  window.addEventListener('scroll', handleWindowScroll, { passive: true })
  window.addEventListener('keydown', handleGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleWindowScroll)
  window.removeEventListener('keydown', handleGlobalKeydown)
})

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

    <!-- Mobile Sticky Bar (<= 860px) -->
    <div v-if="documents.length > 0" class="mobile-doc-bar">
      <button
        type="button"
        class="mobile-doc-selector"
        @click="isMobileDrawerOpen = true"
        title="Cambiar documento"
      >
        <FileText :size="16" class="mobile-doc-icon" />
        <span class="mobile-doc-title">{{ activeDocument?.title ?? 'Documentos' }}</span>
        <span class="mobile-doc-count">({{ documents.length }})</span>
        <ChevronDown :size="16" class="mobile-doc-chevron" />
      </button>

      <button
        type="button"
        class="mobile-search-toggle"
        :class="{ active: isMobileSearchOpen || docSearchQuery.trim().length > 0 }"
        @click="toggleMobileSearch"
        title="Buscar en el documento"
        aria-label="Buscar en el documento"
      >
        <Search :size="17" />
        <span v-if="docSearchQuery.trim()" class="mobile-search-dot" />
      </button>
    </div>

    <!-- Mobile Drawer Backdrop -->
    <div
      v-if="isMobileDrawerOpen"
      class="mobile-drawer-backdrop"
      @click="isMobileDrawerOpen = false"
    />

    <!-- Main Split Layout -->
    <div
      v-if="documents.length > 0"
      class="docs-layout"
      :class="{ dragging: isDragging }"
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <!-- Sidebar / Mobile Drawer -->
      <aside class="docs-sidebar" :class="{ 'mobile-open': isMobileDrawerOpen }">
        <div class="sidebar-mobile-header">
          <span class="sidebar-mobile-title">Documentos ({{ documents.length }})</span>
          <div class="sidebar-mobile-actions">
            <label class="btn-icon-mini upload-mini" title="Importar .md">
              <Upload :size="15" />
              <input
                type="file"
                accept=".md,.markdown,.txt"
                multiple
                class="hidden-file-input"
                @change="handleFileInput"
              />
            </label>
            <button
              type="button"
              class="btn-icon-mini"
              @click="isMobileDrawerOpen = false"
              title="Cerrar lista"
              aria-label="Cerrar lista"
            >
              <X :size="17" />
            </button>
          </div>
        </div>

        <div class="search-box">
          <Search :size="16" class="search-icon" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Filtrar archivos..."
          />
        </div>

        <div class="docs-list">
          <div
            v-for="doc in filteredDocuments"
            :key="doc.id"
            class="doc-item"
            :class="{ active: activeDocument?.id === doc.id }"
            @click="selectDocument(doc.id!)"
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

          <!-- In-document case-insensitive search bar -->
          <div
            class="reader-search-bar"
            :class="{ 'mobile-visible': isMobileSearchOpen || docSearchQuery.trim().length > 0 }"
          >
            <div class="reader-search-input-wrap">
              <Search :size="15" class="reader-search-icon" />
              <input
                ref="docSearchInputRef"
                v-model="docSearchQuery"
                type="text"
                class="reader-search-input"
                placeholder="Buscar en el documento..."
                @keydown="handleDocSearchKeydown"
              />
            </div>

            <div class="reader-search-controls">
              <span v-if="docSearchQuery.trim()" class="reader-search-count">
                {{ docMatchCount > 0 ? `${docActiveMatchIndex + 1} / ${docMatchCount}` : '0 / 0' }}
              </span>

              <button
                type="button"
                class="btn-search-nav"
                :disabled="docMatchCount === 0"
                @click="goToPrevMatch"
                title="Coincidencia anterior (Shift+Enter)"
                aria-label="Coincidencia anterior"
              >
                <ChevronUp :size="16" />
              </button>
              <button
                type="button"
                class="btn-search-nav"
                :disabled="docMatchCount === 0"
                @click="goToNextMatch"
                title="Siguiente coincidencia (Enter)"
                aria-label="Siguiente coincidencia"
              >
                <ChevronDown :size="16" />
              </button>
              <button
                v-if="docSearchQuery || isMobileSearchOpen"
                type="button"
                class="btn-search-nav"
                @click="clearDocSearch(); isMobileSearchOpen = false"
                title="Limpiar búsqueda"
                aria-label="Limpiar búsqueda"
              >
                <X :size="16" />
              </button>
            </div>
          </div>

          <div class="reader-content">
            <MarkdownViewer
              :content="activeDocument.content"
              :search-query="docSearchQuery"
              :active-match-index="docActiveMatchIndex"
              @search-matches-change="handleSearchMatchesChange"
            />
          </div>
        </template>
      </section>
    </div>

    <!-- Floating Scroll-to-Top Button -->
    <button
      v-if="showScrollTop && documents.length > 0"
      type="button"
      class="btn-scroll-top"
      @click="scrollToTop"
      title="Volver arriba"
      aria-label="Volver arriba"
    >
      <ArrowUp :size="18" />
    </button>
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
  overflow-x: clip;
}

.reader-topbar {
  padding: 1.15rem 1.5rem;
  border-bottom: 1px solid var(--border-color);
  background-color: var(--bg-surface-hover);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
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

/* In-document search bar */
.reader-search-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.55rem 1.5rem;
  border-bottom: 1px solid var(--border-color);
  background-color: var(--bg-surface);
  position: sticky;
  top: var(--navbar-height);
  z-index: 30;
}

.reader-search-input-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
}

.reader-search-icon {
  position: absolute;
  left: 0.65rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
  pointer-events: none;
}

.reader-search-input {
  padding: 0.38rem 0.65rem 0.38rem 2rem;
  font-size: 0.85rem;
}

.reader-search-controls {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-shrink: 0;
}

.reader-search-count {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-muted);
  padding: 0 0.35rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.btn-search-nav {
  width: 28px;
  height: 28px;
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  border: 1px solid transparent;
}

.btn-search-nav:hover:not(:disabled) {
  background-color: var(--bg-surface-hover);
  color: var(--text-main);
  border-color: var(--border-color);
}

.btn-search-nav:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.reader-content {
  padding: 1.75rem 2rem;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-x: hidden;
}

/* Mobile sticky bar, drawer & floating button (hidden on desktop) */
.mobile-doc-bar {
  display: none;
}

.mobile-drawer-backdrop {
  display: none;
}

.sidebar-mobile-header {
  display: none;
}

.btn-scroll-top {
  position: fixed;
  right: 1.25rem;
  bottom: 1.25rem;
  z-index: 45;
  width: 42px;
  height: 42px;
  border-radius: var(--radius-full);
  background-color: var(--primary);
  color: var(--text-inverse);
  box-shadow: var(--shadow-md);
}

.btn-scroll-top:hover {
  background-color: var(--primary-hover);
  transform: translateY(-2px);
}

@media (max-width: 860px) {
  .mobile-doc-bar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: 46px;
    padding: 0.35rem 0.5rem;
    background-color: var(--bg-surface);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-sm);
    position: sticky;
    top: var(--navbar-height);
    z-index: 40;
  }

  .mobile-doc-selector {
    flex: 1;
    min-width: 0;
    justify-content: flex-start;
    padding: 0.35rem 0.5rem;
    border-radius: var(--radius-sm);
    color: var(--text-main);
    font-size: 0.875rem;
    font-weight: 600;
    gap: 0.45rem;
  }

  .mobile-doc-selector:hover {
    background-color: var(--bg-surface-hover);
  }

  .mobile-doc-icon {
    color: var(--primary);
    flex-shrink: 0;
  }

  .mobile-doc-title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mobile-doc-count {
    font-size: 0.78rem;
    font-weight: 500;
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .mobile-doc-chevron {
    margin-left: auto;
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .mobile-search-toggle {
    position: relative;
    width: 34px;
    height: 34px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-color);
    background-color: var(--bg-surface-hover);
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .mobile-search-toggle.active {
    background-color: var(--primary-light);
    border-color: var(--primary);
    color: var(--primary-text);
  }

  .mobile-search-dot {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: var(--primary);
  }

  .mobile-drawer-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    background-color: rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(2px);
    z-index: 85;
  }

  .docs-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .docs-sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    width: min(85vw, 320px);
    max-width: 100%;
    height: 100dvh;
    max-height: 100dvh;
    z-index: 90;
    border-radius: 0 var(--radius-lg) var(--radius-lg) 0;
    transform: translateX(-105%);
    transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
    box-shadow: var(--shadow-lg);
  }

  .docs-sidebar.mobile-open {
    transform: translateX(0);
  }

  .sidebar-mobile-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid var(--border-color);
  }

  .sidebar-mobile-title {
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--text-main);
  }

  .sidebar-mobile-actions {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  .upload-mini {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .reader-search-bar {
    display: none;
    padding: 0.55rem 0.9rem;
    top: calc(var(--navbar-height) + 46px);
    z-index: 39;
  }

  .reader-search-bar.mobile-visible {
    display: flex;
  }

  .reader-content {
    padding: 1.25rem;
  }
}

@media (max-width: 640px) {
  .documents-view {
    gap: 0.75rem;
  }

  .docs-header {
    gap: 0.5rem;
    align-items: center;
    flex-wrap: nowrap;
  }

  .page-title {
    font-size: 1.2rem;
  }

  .page-subtitle {
    display: none;
  }

  .docs-header .upload-trigger {
    width: auto;
    padding: 0.45rem 0.8rem;
    font-size: 0.85rem;
    flex-shrink: 0;
  }

  .docs-sidebar {
    padding: 0.9rem;
  }

  .reader-topbar {
    padding: 0.85rem 1rem;
  }

  .reader-title {
    font-size: 1.1rem;
  }

  .reader-content {
    padding: 1rem;
  }

  .btn-scroll-top {
    right: 0.9rem;
    bottom: 0.9rem;
  }
}
</style>
