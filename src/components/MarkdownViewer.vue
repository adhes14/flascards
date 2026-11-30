<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import mermaid from 'mermaid'
import 'katex/dist/katex.min.css'
import '../styles/markdown.css'
import {
  renderMarkdown,
  normalizeAnchorTarget,
  findCaseInsensitiveRanges
} from '../core/markdown'

const props = defineProps<{
  content: string
  searchQuery?: string
  activeMatchIndex?: number
}>()

const emit = defineEmits<{
  (e: 'search-matches-change', count: number): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const renderedHtml = computed(() => renderMarkdown(props.content))

let mermaidCounter = 0
let themeObserver: MutationObserver | null = null
let matchElements: HTMLElement[] = []
let tableScrollCleanups: Array<() => void> = []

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

function handleContentClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  const anchor = target?.closest('a[href]') as HTMLAnchorElement | null
  if (!anchor) return

  const href = anchor.getAttribute('href')
  if (!href || !href.startsWith('#')) return

  event.preventDefault()

  const container = containerRef.value
  if (!container) return

  const rawHash = href.slice(1)
  if (!rawHash) return

  let decodedHash = rawHash
  try {
    decodedHash = decodeURIComponent(rawHash)
  } catch {
    decodedHash = rawHash
  }

  const candidates = Array.from(container.querySelectorAll<HTMLElement>('[id]'))
  let heading = candidates.find(el => el.id === decodedHash || el.id === rawHash)

  if (!heading) {
    const normalizedTarget = normalizeAnchorTarget(rawHash)
    heading = candidates.find(el => normalizeAnchorTarget(el.id) === normalizedTarget)
  }

  if (heading) {
    heading.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

function cleanupTableScrollIndicators() {
  for (const cleanup of tableScrollCleanups) {
    cleanup()
  }
  tableScrollCleanups = []
}

function updateTableScrollState(containerEl: HTMLElement, wrapperEl: HTMLElement) {
  const maxScroll = wrapperEl.scrollWidth - wrapperEl.clientWidth
  const canScrollLeft = wrapperEl.scrollLeft > 2
  const canScrollRight = maxScroll > 2 && wrapperEl.scrollLeft < maxScroll - 2
  containerEl.classList.toggle('can-scroll-left', canScrollLeft)
  containerEl.classList.toggle('can-scroll-right', canScrollRight)
}

async function setupTableScrollIndicators() {
  cleanupTableScrollIndicators()
  await nextTick()

  const root = containerRef.value
  if (!root) return

  const containers = root.querySelectorAll<HTMLElement>('.table-container')
  for (const tableContainer of Array.from(containers)) {
    const wrapper = tableContainer.querySelector<HTMLElement>('.table-wrapper')
    if (!wrapper) continue

    const update = () => updateTableScrollState(tableContainer, wrapper)
    update()

    wrapper.addEventListener('scroll', update, { passive: true })

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(update)
      resizeObserver.observe(wrapper)
      const tableEl = wrapper.querySelector('table')
      if (tableEl) resizeObserver.observe(tableEl)
    } else {
      window.addEventListener('resize', update, { passive: true })
    }

    tableScrollCleanups.push(() => {
      wrapper.removeEventListener('scroll', update)
      if (resizeObserver) {
        resizeObserver.disconnect()
      } else {
        window.removeEventListener('resize', update)
      }
    })
  }
}

function clearSearchHighlights(container: HTMLElement) {
  const existingMarks = container.querySelectorAll('mark.md-search-hit')
  const parentsToNormalize = new Set<Node>()

  for (const mark of Array.from(existingMarks)) {
    const parent = mark.parentNode
    if (!parent) continue
    const textNode = document.createTextNode(mark.textContent ?? '')
    parent.replaceChild(textNode, mark)
    parentsToNormalize.add(parent)
  }

  for (const parent of parentsToNormalize) {
    parent.normalize()
  }

  matchElements = []
}

function updateActiveHighlight(shouldScroll: boolean) {
  for (const el of matchElements) {
    el.classList.remove('is-active')
  }

  if (matchElements.length === 0) return

  const requested = props.activeMatchIndex ?? 0
  const idx = Math.max(0, Math.min(requested, matchElements.length - 1))
  const activeEl = matchElements[idx]
  activeEl.classList.add('is-active')

  if (shouldScroll) {
    activeEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
  }
}

async function applySearchHighlights() {
  await nextTick()
  const container = containerRef.value
  if (!container) return

  clearSearchHighlights(container)

  const query = props.searchQuery?.trim() ?? ''
  if (!query) {
    emit('search-matches-change', 0)
    return
  }

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  const nodesToHighlight: Array<{
    node: Text
    ranges: Array<{ start: number; end: number }>
  }> = []

  let currentNode = walker.nextNode()
  while (currentNode) {
    if (currentNode.nodeType === Node.TEXT_NODE) {
      const textNode = currentNode as Text
      const parentEl = textNode.parentElement
      if (
        parentEl &&
        !parentEl.closest('.mermaid-diagram, svg, script, style, .katex-mathml')
      ) {
        const value = textNode.nodeValue ?? ''
        const ranges = findCaseInsensitiveRanges(value, query)
        if (ranges.length > 0) {
          nodesToHighlight.push({ node: textNode, ranges })
        }
      }
    }
    currentNode = walker.nextNode()
  }

  for (const { node, ranges } of nodesToHighlight) {
    const text = node.nodeValue ?? ''
    const fragment = document.createDocumentFragment()
    let cursor = 0

    for (const range of ranges) {
      if (range.start > cursor) {
        fragment.appendChild(document.createTextNode(text.slice(cursor, range.start)))
      }
      const mark = document.createElement('mark')
      mark.className = 'md-search-hit'
      mark.textContent = text.slice(range.start, range.end)
      fragment.appendChild(mark)
      matchElements.push(mark)
      cursor = range.end
    }

    if (cursor < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(cursor)))
    }

    node.parentNode?.replaceChild(fragment, node)
  }

  emit('search-matches-change', matchElements.length)
  updateActiveHighlight(matchElements.length > 0)
}

onMounted(() => {
  renderMermaidDiagrams()
  applySearchHighlights()
  setupTableScrollIndicators()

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
  cleanupTableScrollIndicators()
})

watch(renderedHtml, () => {
  renderMermaidDiagrams()
  applySearchHighlights()
  setupTableScrollIndicators()
})

watch(
  () => props.searchQuery,
  () => {
    applySearchHighlights()
  }
)

watch(
  () => props.activeMatchIndex,
  () => {
    updateActiveHighlight(true)
  }
)
</script>

<template>
  <article
    ref="containerRef"
    class="markdown-body"
    v-html="renderedHtml"
    @click="handleContentClick"
  />
</template>
