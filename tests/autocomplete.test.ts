import { describe, expect, it } from 'vitest'
import {
  buildLocalDictionary,
  extractWordPrefix,
  getLocalSuggestions
} from '../src/shared/autocompleteEngine'
import type { Chapter, Character, LocationCard } from '../src/shared/types'

describe('autocompleteEngine', () => {
  const chapters: Chapter[] = [
    {
      id: 'ch1',
      title: 'Cap 1',
      section: 'body',
      contentHtml: '<p>El crepúsculo iluminaba la fortaleza. El crepúsculo siempre volvía.</p>',
      wordCount: 10,
      notes: '',
      updatedAt: ''
    }
  ]

  const characters: Character[] = [
    {
      id: 'c1',
      name: 'Elena Rostova',
      alias: 'La Sombra',
      role: 'protagonist',
      age: '',
      appearance: '',
      personality: '',
      biography: '',
      arc: '',
      notes: '',
      tags: [],
      color: '#0f766e',
      updatedAt: ''
    }
  ]

  const locations: LocationCard[] = [
    {
      id: 'l1',
      name: 'Valdoria',
      category: 'Ciudad',
      summary: '',
      details: '',
      tags: [],
      updatedAt: ''
    }
  ]

  it('extracts word prefix before cursor correctly', () => {
    expect(extractWordPrefix('Hola Ele')).toBe('Ele')
    expect(extractWordPrefix('El crepús')).toBe('crepús')
    expect(extractWordPrefix('Hola ')).toBe('')
    expect(extractWordPrefix('Hola.')).toBe('')
  })

  it('prioritizes characters and locations and computes exact ghost suffix', () => {
    const dict = buildLocalDictionary(chapters, characters, locations, 'es')

    const charSuggestions = getLocalSuggestions('Ele', dict)
    expect(charSuggestions[0].text).toBe('Elena Rostova')
    expect(charSuggestions[0].suffix).toBe('na Rostova')
    expect(charSuggestions[0].category).toBe('character')

    const locSuggestions = getLocalSuggestions('val', dict)
    expect(locSuggestions[0].text).toBe('Valdoria')
    expect(locSuggestions[0].suffix).toBe('doria')
    expect(locSuggestions[0].category).toBe('location')
  })

  it('matches accented manuscript words accent-insensitively and skips short/exact prefixes', () => {
    const dict = buildLocalDictionary(chapters, characters, locations, 'es')

    const msSuggestions = getLocalSuggestions('crepus', dict)
    expect(msSuggestions.some((s) => s.text === 'crepúsculo')).toBe(true)

    expect(getLocalSuggestions('c', dict)).toHaveLength(0)
    expect(getLocalSuggestions('Valdoria', dict).some((s) => s.text === 'Valdoria')).toBe(false)
  })

  it('only suggests general vocabulary in the selected locale', () => {
    const dictEs = buildLocalDictionary([], [], [], 'es')
    expect(getLocalSuggestions('mean', dictEs).some((s) => s.text === 'meanwhile')).toBe(false)
    expect(getLocalSuggestions('mien', dictEs).some((s) => s.text === 'mientras')).toBe(true)

    const dictEn = buildLocalDictionary([], [], [], 'en')
    expect(getLocalSuggestions('mien', dictEn).some((s) => s.text === 'mientras')).toBe(false)
    expect(getLocalSuggestions('mean', dictEn).some((s) => s.text === 'meanwhile')).toBe(true)
  })
})
