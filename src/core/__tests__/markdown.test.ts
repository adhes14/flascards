import { describe, it, expect } from 'vitest'
import { renderMarkdown } from '../markdown'

describe('renderMarkdown', () => {
  it('renders GFM headings, tables, and task lists', () => {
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
    expect(html).toContain('<h1>Título Principal</h1>')
    expect(html).toContain('<table>')
    expect(html).toContain('type="checkbox"')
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
