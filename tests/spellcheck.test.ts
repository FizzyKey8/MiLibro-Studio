import { describe, expect, it } from 'vitest'
import { SpellcheckService } from '../src/main/services/spellcheck'

describe('SpellcheckService (Hunspell ES/EN)', () => {
  it('detects Spanish typos and suggests corrections', () => {
    const svc = new SpellcheckService()
    const misspelled = svc.checkWords(
      ['hola', 'estoy', 'escribiendo', 'hjola', 'sii', 'hacerco', 'abrio', 'excribir', 'niña', 'puerta'],
      'es'
    )

    expect(misspelled).toContain('hjola')
    expect(misspelled).toContain('sii')
    expect(misspelled).toContain('hacerco')
    expect(misspelled).toContain('abrio')
    expect(misspelled).toContain('excribir')

    expect(misspelled).not.toContain('hola')
    expect(misspelled).not.toContain('estoy')
    expect(misspelled).not.toContain('escribiendo')
    expect(misspelled).not.toContain('niña')
    expect(misspelled).not.toContain('puerta')

    expect(svc.suggest('abrio', 'es')).toContain('abrió')
  })

  it('ignores session words (characters/locations) and custom dictionary words', () => {
    const svc = new SpellcheckService(['Zafiro'])
    svc.addSessionWords(['Valdoria', 'Elena Rostova'])

    const misspelled = svc.checkWords(['Valdoria', 'Rostova', 'Zafiro', 'hjola'], 'es')
    expect(misspelled).toEqual(['hjola'])
  })

  it('detects English typos when locale is en', () => {
    const svc = new SpellcheckService()
    const misspelled = svc.checkWords(['hello', 'world', 'helo', 'wrold'], 'en')
    expect(misspelled).toContain('helo')
    expect(misspelled).toContain('wrold')
    expect(misspelled).not.toContain('hello')
    expect(misspelled).not.toContain('world')
  })
})
