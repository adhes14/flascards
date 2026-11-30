import { describe, it, expect } from 'vitest'
import {
  renderMarkdown,
  slugifyHeading,
  normalizeAnchorTarget,
  findCaseInsensitiveRanges
} from '../markdown'

describe('renderMarkdown', () => {
  it('renders GFM headings with anchor ids, tables, and task lists', () => {
    const md = [
      '# Título Principal',
      '',
      '- [x] Tarea completada',
      '- [ ] Tarea pendiente',
      '',
      '| Col A | Col B |',
      '| --- | --- |',
      '| 1 | 2 |'
    ].join('\n')

    const html = renderMarkdown(md)
    expect(html).toContain('<h1 id="título-principal">Título Principal</h1>')
    expect(html).toContain('<table>')
    expect(html).toContain('type="checkbox"')
  })

  it('generates GitHub-style heading ids for numbered, inline-formatted, and duplicate headings', () => {
    const md = [
      '## 1. Generalidades',
      '',
      '### Conceptos **clave** y `código`',
      '',
      '## Resumen',
      '',
      '## Resumen'
    ].join('\n')

    const html = renderMarkdown(md)
    expect(html).toContain('<h2 id="1-generalidades">1. Generalidades</h2>')
    expect(html).toContain('<h3 id="conceptos-clave-y-código">Conceptos <strong>clave</strong> y <code>código</code></h3>')
    expect(html).toContain('<h2 id="resumen">Resumen</h2>')
    expect(html).toContain('<h2 id="resumen-1">Resumen</h2>')
  })

  it('highlights code blocks with highlight.js', () => {
    const md = '```ts\nconst x: number = 42\n```'
    const html = renderMarkdown(md)
    expect(html).toContain('class="hljs language-ts"')
    expect(html).toContain('hljs-keyword')
  })

  it('renders inline and block KaTeX formulas without touching code blocks', () => {
    const md = 'Inline $E = mc^2$ y bloque:\n\n$$\n\\sum_{i=1}^{n} i\n$$\n\nCódigo: `$no_math$`'
    const html = renderMarkdown(md)
    expect(html).toContain('class="katex"')
    expect(html).toContain('class="katex-block"')
    expect(html).toContain('<code>$no_math$</code>')
  })

  it('emits mermaid placeholder with encoded diagram code', () => {
    const md = '```mermaid\ngraph TD\n  A --> B\n```'
    const html = renderMarkdown(md)
    expect(html).toContain('class="mermaid-diagram"')
    expect(html).toContain('data-mermaid="')
    expect(html).toContain(encodeURIComponent('graph TD\n  A --> B'))
  })

  it('strips script tags and inline event handlers', () => {
    const md = 'Hola <script>alert(1)</script><img src="x" onerror="alert(2)" />'
    const html = renderMarkdown(md)
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('onerror=')
  })
})

describe('slugifyHeading and normalizeAnchorTarget', () => {
  it('slugifies headings consistently', () => {
    expect(slugifyHeading('1. Generalidades')).toBe('1-generalidades')
    expect(slugifyHeading('Introducción: Conceptos (Básicos)')).toBe('introducción-conceptos-básicos')
    expect(slugifyHeading('<strong>Hola</strong> &amp; Mundo')).toBe('hola-mundo')
  })

  it('normalizes anchors ignoring accents, hash prefix, and URL encoding', () => {
    expect(normalizeAnchorTarget('#1-generalidades')).toBe('1-generalidades')
    expect(normalizeAnchorTarget('#1-introduccion')).toBe(normalizeAnchorTarget('1-introducción'))
    expect(normalizeAnchorTarget('#t%C3%ADtulo-principal')).toBe(normalizeAnchorTarget('título-principal'))
  })
})

describe('findCaseInsensitiveRanges', () => {
  it('finds non-overlapping case-insensitive matches including regex special chars', () => {
    expect(findCaseInsensitiveRanges('Hola mundo, HOLA otra vez', 'hola')).toEqual([
      { start: 0, end: 4 },
      { start: 12, end: 16 }
    ])
    expect(findCaseInsensitiveRanges('Precio (USD) y (usd)', '(Usd)')).toEqual([
      { start: 7, end: 12 },
      { start: 15, end: 20 }
    ])
    expect(findCaseInsensitiveRanges('aaaa', 'aa')).toEqual([
      { start: 0, end: 2 },
      { start: 2, end: 4 }
    ])
    expect(findCaseInsensitiveRanges('texto', '')).toEqual([])
  })
})
