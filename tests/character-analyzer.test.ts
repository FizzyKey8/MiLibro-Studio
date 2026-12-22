import { describe, expect, it } from 'vitest'
import { analyzeManuscript } from '../src/shared/characterAnalyzer'
import type { Chapter, Character, CharacterGraphData } from '../src/shared/types'

describe('characterAnalyzer', () => {
  const sampleChapters: Chapter[] = [
    {
      id: 'ch1',
      title: 'Capítulo 1',
      section: 'body',
      contentHtml: `
        <p>Aquella noche, Elena miró a su hermano Marco con tristeza.</p>
        <p>—No debiste irte —dijo Elena.</p>
        <p>Marco había traicionado a Elena años atrás, pero su mentora Clara intentaba reconciliarlos.</p>
        <p>Clara le enseñó a Elena cómo escuchar el viento. Mientras tanto, el lunes llegaría sin aviso.</p>
      `,
      wordCount: 50,
      notes: '',
      updatedAt: '2026-01-01T00:00:00.000Z'
    }
  ]

  const emptyGraph: CharacterGraphData = { positions: {}, relationships: [] }

  it('detects recurring proper names and filters stopwords and days', () => {
    const result = analyzeManuscript(sampleChapters, [], emptyGraph, [], 'es')
    const names = result.suggestedCharacters.map((c) => c.name)

    expect(names).toContain('Elena')
    expect(names).toContain('Marco')
    expect(names).toContain('Clara')
    expect(names).not.toContain('Lunes')
    expect(names).not.toContain('Aquella')
    expect(names).not.toContain('Mientras')
  })

  it('detects relationships with bilingual keywords', () => {
    const result = analyzeManuscript(sampleChapters, [], emptyGraph, [], 'es')
    const relKey = (a: string, b: string) => [a, b].sort().join('|')
    const byPair = new Map(result.suggestedRelationships.map((r) => [relKey(r.sourceName, r.targetName), r]))

    expect(byPair.get(relKey('Elena', 'Marco'))?.type).toBe('family')
    expect(byPair.get(relKey('Clara', 'Elena'))?.type).toBe('mentor')
  })

  it('excludes existing characters, ignored names, and existing relationships', () => {
    const existing: Character[] = [
      {
        id: 'c1',
        name: 'Elena',
        alias: '',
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
      },
      {
        id: 'c2',
        name: 'Marco',
        alias: '',
        role: 'supporting',
        age: '',
        appearance: '',
        personality: '',
        biography: '',
        arc: '',
        notes: '',
        tags: [],
        color: '#2563eb',
        updatedAt: ''
      }
    ]
    const graph: CharacterGraphData = {
      positions: {},
      relationships: [
        {
          id: 'r1',
          sourceId: 'c1',
          targetId: 'c2',
          type: 'family',
          label: 'hermano',
          bidirectional: true,
          notes: ''
        }
      ]
    }

    const result = analyzeManuscript(sampleChapters, existing, graph, ['Clara'], 'es')
    expect(result.suggestedCharacters).toHaveLength(0)
    expect(result.suggestedRelationships).toHaveLength(0)
  })
})
