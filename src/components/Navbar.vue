<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { Sparkles, Moon, Sun, ArrowLeft, FileDown, Layers, FileText } from 'lucide-vue-next'

const props = defineProps<{
  currentView: 'decks' | 'deck-detail' | 'study' | 'eval' | 'documents'
  currentDeckName?: string
}>()

const emit = defineEmits<{
  (e: 'navigate', view: 'decks' | 'documents'): void
  (e: 'open-import-export'): void
}>()

const isDark = ref(false)

onMounted(() => {
  const savedTheme = localStorage.getItem('flashcards-theme')
  if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    isDark.value = true
    document.documentElement.setAttribute('data-theme', 'dark')
  } else {
    isDark.value = false
    document.documentElement.setAttribute('data-theme', 'light')
  }
})

function toggleTheme() {
  isDark.value = !isDark.value
  const theme = isDark.value ? 'dark' : 'light'
  document.documentElement.setAttribute('data-theme', theme)
  localStorage.setItem('flashcards-theme', theme)
}
</script>

<template>
  <header class="navbar">
    <div class="navbar-container">
      <div class="navbar-left">
        <button
          v-if="currentView !== 'decks' && currentView !== 'documents'"
          class="nav-back-btn"
          @click="emit('navigate', 'decks')"
          title="Volver a la lista de mazos"
        >
          <ArrowLeft :size="20" />
          <span>Mazos</span>
        </button>

        <div class="brand" @click="emit('navigate', 'decks')">
          <div class="brand-icon">
            <Sparkles :size="20" />
          </div>
          <div class="brand-text">
            <span class="brand-title">Flashcards</span>
            <span v-if="currentDeckName && currentView !== 'decks' && currentView !== 'documents'" class="brand-deck-tag">
              / {{ currentDeckName }}
            </span>
          </div>
        </div>

        <nav class="nav-tabs" aria-label="Secciones principales">
          <button
            class="nav-tab-btn"
            :class="{ active: currentView !== 'documents' }"
            @click="emit('navigate', 'decks')"
          >
            <Layers :size="16" />
            <span class="btn-text">Mazos</span>
          </button>
          <button
            class="nav-tab-btn"
            :class="{ active: currentView === 'documents' }"
            @click="emit('navigate', 'documents')"
          >
            <FileText :size="16" />
            <span class="btn-text">Documentos</span>
          </button>
        </nav>
      </div>

      <div class="navbar-right">
        <button
          class="btn-nav"
          @click="emit('open-import-export')"
          title="Importar o exportar tarjetas"
        >
          <FileDown :size="18" />
          <span class="btn-text">Importar / Exportar</span>
        </button>

        <button
          class="theme-toggle-btn"
          @click="toggleTheme"
          :title="isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
        >
          <Sun v-if="isDark" :size="20" />
          <Moon v-else :size="20" />
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.navbar {
  position: sticky;
  top: 0;
  z-index: 50;
  background-color: var(--bg-surface);
  border-bottom: 1px solid var(--border-color);
  box-shadow: var(--shadow-sm);
  padding: 0.75rem 1.25rem;
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.navbar-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.navbar-left {
  display: flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
  flex: 1;
}

.nav-back-btn {
  color: var(--text-muted);
  background-color: var(--bg-surface-hover);
  padding: 0.45rem 0.85rem;
  border-radius: var(--radius-md);
  font-size: 0.875rem;
  border: 1px solid var(--border-color);
  flex-shrink: 0;
}

.nav-back-btn:hover {
  color: var(--text-main);
  background-color: var(--border-color);
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  cursor: pointer;
  min-width: 0;
}

.brand-icon {
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  color: #ffffff;
  padding: 0.4rem;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.brand-text {
  display: flex;
  align-items: baseline;
  min-width: 0;
  overflow: hidden;
}

.brand-title {
  font-weight: 700;
  font-size: 1.15rem;
  letter-spacing: -0.02em;
  flex-shrink: 0;
}

.brand-deck-tag {
  color: var(--text-muted);
  font-size: 0.95rem;
  margin-left: 0.35rem;
  font-weight: 500;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-tabs {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-left: 0.5rem;
  padding-left: 0.75rem;
  border-left: 1px solid var(--border-color);
  flex-shrink: 0;
}

.nav-tab-btn {
  padding: 0.42rem 0.75rem;
  border-radius: var(--radius-md);
  font-size: 0.875rem;
  color: var(--text-muted);
}

.nav-tab-btn:hover {
  color: var(--text-main);
  background-color: var(--bg-surface-hover);
}

.nav-tab-btn.active {
  background-color: var(--primary-light);
  color: var(--primary-text);
  font-weight: 600;
}

.navbar-right {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-shrink: 0;
}

.btn-nav {
  background-color: var(--bg-surface);
  color: var(--text-main);
  border: 1px solid var(--border-color);
  padding: 0.45rem 0.85rem;
  border-radius: var(--radius-md);
  font-size: 0.875rem;
}

.btn-nav:hover {
  background-color: var(--bg-surface-hover);
}

.theme-toggle-btn {
  background-color: var(--bg-surface-hover);
  color: var(--text-muted);
  border: 1px solid var(--border-color);
  width: 38px;
  height: 38px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
}

.theme-toggle-btn:hover {
  color: var(--text-main);
}

@media (max-width: 640px) {
  .navbar {
    padding: 0.65rem 0.75rem;
  }

  .navbar-container {
    gap: 0.5rem;
  }

  .navbar-left {
    gap: 0.5rem;
  }

  .navbar-right {
    gap: 0.45rem;
  }

  .btn-text,
  .nav-back-btn span,
  .brand-deck-tag {
    display: none;
  }

  .nav-back-btn {
    padding: 0.45rem 0.55rem;
  }

  .brand {
    gap: 0.45rem;
  }

  .brand-title {
    font-size: 1rem;
  }

  .nav-tabs {
    margin-left: 0.15rem;
    padding-left: 0.45rem;
    gap: 0.25rem;
  }

  .nav-tab-btn,
  .btn-nav {
    padding: 0.45rem 0.6rem;
  }
}
</style>
