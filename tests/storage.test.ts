import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import fs from 'fs/promises'
import os from 'os'
import path from 'path'
import { StorageService } from '../src/main/services/storage'

describe('StorageService', () => {
  let tmpRoot: string
  let storage: StorageService

  beforeEach(async () => {
    tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'milibro-test-'))
    storage = new StorageService(path.join(tmpRoot, 'config'), path.join(tmpRoot, 'library'))
  })

  afterEach(async () => {
    await fs.rm(tmpRoot, { recursive: true, force: true })
  })

  it('creates, updates, lists, and deletes books atomically', async () => {
    const book = await storage.createBook({
      title: 'El Viaje del Norte',
      author: 'Ana Torres',
      wordGoal: 40000
    })
    expect(book.title).toBe('El Viaje del Norte')
    expect(book.chapterOrder.length).toBe(1)

    const list = await storage.listBooks()
    expect(list).toHaveLength(1)
    expect(list[0].id).toBe(book.id)

    const chapters = await storage.listChapters(book.id)
    expect(chapters).toHaveLength(1)

    const { chapter: saved } = await storage.saveChapter(book.id, {
      ...chapters[0],
      contentHtml: '<p>Había una vez un reino lejano.</p>'
    })
    expect(saved.wordCount).toBe(6)

    // Snapshot & restore
    const snap = await storage.createSnapshot(book.id, saved.id, 'Primera versión')
    await storage.saveChapter(book.id, {
      ...saved,
      contentHtml: '<p>Texto modificado.</p>'
    })
    const restored = await storage.restoreSnapshot(book.id, saved.id, snap.id)
    expect(restored.contentHtml).toContain('Había una vez')

    await storage.deleteBook(book.id)
    expect(await storage.listBooks()).toHaveLength(0)
  })

  it('persists characters, mini-biographies, and relationship graph', async () => {
    const book = await storage.createBook({ title: 'Crónicas' })
    const c1 = await storage.saveCharacter(book.id, {
      id: '',
      name: 'Elena',
      alias: 'La Sombra',
      role: 'protagonist',
      age: '24',
      appearance: 'Ojos grises',
      personality: 'Valiente',
      biography: 'Creció en las montañas del sur.',
      arc: 'Recuperar la corona',
      notes: '',
      tags: ['magia'],
      color: '#0f766e',
      updatedAt: ''
    })
    const c2 = await storage.saveCharacter(book.id, {
      id: '',
      name: 'Marco',
      alias: '',
      role: 'antagonist',
      age: '32',
      appearance: 'Alto',
      personality: 'Calculador',
      biography: 'Ex-mentor de Elena.',
      arc: 'Controlar el consejo',
      notes: '',
      tags: [],
      color: '#dc2626',
      updatedAt: ''
    })

    await storage.saveCharacterGraph(book.id, {
      positions: {
        [c1.id]: { x: 100, y: 120 },
        [c2.id]: { x: 320, y: 120 }
      },
      relationships: [
        {
          id: 'rel-1',
          sourceId: c1.id,
          targetId: c2.id,
          type: 'rival',
          label: 'Traición',
          bidirectional: true,
          notes: ''
        }
      ]
    })

    const graph = await storage.getCharacterGraph(book.id)
    expect(graph.relationships).toHaveLength(1)
    expect(graph.positions[c1.id]).toEqual({ x: 100, y: 120 })

    // Deleting c2 should also clean up its relationship
    await storage.deleteCharacter(book.id, c2.id)
    const updatedGraph = await storage.getCharacterGraph(book.id)
    expect(updatedGraph.relationships).toHaveLength(0)
  })
})
