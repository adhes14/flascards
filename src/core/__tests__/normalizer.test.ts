import { describe, it, expect } from 'vitest'
import { normalizeText, checkAnswer } from '../normalizer'

describe('normalizer', () => {
  it('strips accents and normalizes case', () => {
    expect(normalizeText('Canción')).toBe('cancion')
    expect(normalizeText('Árbol')).toBe('arbol')
    expect(normalizeText('Eléctrico')).toBe('electrico')
  })

  it('collapses whitespaces and trims punctuation', () => {
    expect(normalizeText('  Hola    mundo!  ')).toBe('hola mundo')
    expect(normalizeText('¿Qué es esto?')).toBe('que es esto')
    expect(normalizeText('"Respuesta exacta."')).toBe('respuesta exacta')
  })

  it('correctly compares equivalent answers with formatting differences', () => {
    expect(checkAnswer('HTML', 'html')).toBe(true)
    expect(checkAnswer('  reactividad  ', 'Reactividad')).toBe(true)
    expect(checkAnswer('programacion orientada a objetos', 'Programación Orientada a Objetos')).toBe(true)
  })

  it('rejects incorrect answers', () => {
    expect(checkAnswer('GET', 'POST')).toBe(false)
    expect(checkAnswer('', 'HTML')).toBe(false)
  })
})
