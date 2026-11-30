<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import mermaid from 'mermaid'
import 'katex/dist/katex.min.css'
import '../styles/markdown.css'
import { renderMarkdown } from '../core/markdown'

const props = defineProps<{
  content: string
}>()

const containerRef = ref<HTMLElement | null>(null)
const renderedHtml = computed(() => renderMarkdown(props.content))

let mermaidCounter = 0
let themeObserver: MutationObserver | null = null

function getActiveTheme(): 'dark' | 'default' {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'default'
}

async function renderMermaidDiagrams() {
  await nextTick()
  const container = containerRef.value
  if (!container) return

  const blocks = container.querySelectorAll<HTMLElement>('.mermaid-diagram[data-mermaid]')
  if (blocks.length === 0) return

  mermaid.initialize({
    startOnLoad: false,
    theme: getActiveTheme(),
    securityLevel: 'strict'
  })

  for (const el of Array.from(blocks)) {
    const encoded = el.getAttribute('data-mermaid')
    if (!encoded) continue
    try {
      const code = decodeURIComponent(encoded)
      const id = `mermaid-svg-${++mermaidCounter}`
      const { svg } = await mermaid.render(id, code)
      el.innerHTML = svg
    } catch {
      // Keep fallback pre text if diagram syntax is invalid
    }
  }
}

onMounted(() => {
  renderMermaidDiagrams()

  themeObserver = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.attributeName === 'data-theme') {
        renderMermaidDiagrams()
        break
      }
    }
  })

  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  })
})

onBeforeUnmount(() => {
  themeObserver?.disconnect()
})

watch(renderedHtml, () => {
  renderMermaidDiagrams()
})
</script>

<template>
  <article
    ref="containerRef"
    class="markdown-body"
    v-html="renderedHtml"
  />
</template>
