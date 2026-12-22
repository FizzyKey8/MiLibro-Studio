import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import crypto from 'crypto'
import type {
  AppConfig,
  BookMetadata,
  BookSummary,
  Chapter,
  ChapterSnapshot,
  Character,
  CharacterGraphData,
  CreateBookInput,
  CreateChapterInput,
  LocationCard,
  PlotCard
} from '@shared/types'

export function countWordsFromHtml(html: string): number {
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return 0
  return text.split(' ').length
}

function slugify(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'libro'
  )
}

function todayKey(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true })
}

export async function writeFileAtomic(filePath: string, content: string | Buffer): Promise<void> {
  await ensureDir(path.dirname(filePath))
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.tmp`
  await fs.writeFile(tmpPath, content)
  await fs.rename(tmpPath, filePath)
}

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export class StorageService {
  private configPath: string
  private defaultLibraryPath: string

  constructor(configDir: string, defaultLibraryPath: string) {
    this.configPath = path.join(configDir, 'config.json')
    this.defaultLibraryPath = defaultLibraryPath
  }

  async getConfig(): Promise<AppConfig> {
    const defaults: AppConfig = {
      libraryPath: this.defaultLibraryPath,
      locale: 'es',
      uiTheme: 'light',
      editorFont: 'serif',
      editorFontSize: 18
    }
    const existing = await readJson<Partial<AppConfig>>(this.configPath, {})
    const merged: AppConfig = { ...defaults, ...existing }
    if (!merged.libraryPath) merged.libraryPath = this.defaultLibraryPath
    await ensureDir(merged.libraryPath)
    return merged
  }

  async updateConfig(patch: Partial<AppConfig>): Promise<AppConfig> {
    const current = await this.getConfig()
    const next: AppConfig = { ...current, ...patch }
    await writeFileAtomic(this.configPath, JSON.stringify(next, null, 2))
    await ensureDir(next.libraryPath)
    return next
  }

  private async getBookDir(bookId: string): Promise<string> {
    const config = await this.getConfig()
    const entries = await fs.readdir(config.libraryPath, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const candidate = path.join(config.libraryPath, entry.name)
      const meta = await readJson<BookMetadata | null>(path.join(candidate, 'book.json'), null)
      if (meta && meta.id === bookId) {
        return candidate
      }
    }
    throw new Error(`Book not found: ${bookId}`)
  }

  async listBooks(): Promise<BookSummary[]> {
    const config = await this.getConfig()
    await ensureDir(config.libraryPath)
    const entries = await fs.readdir(config.libraryPath, { withFileTypes: true })
    const books: BookSummary[] = []

    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const bookDir = path.join(config.libraryPath, entry.name)
      const meta = await readJson<BookMetadata | null>(path.join(bookDir, 'book.json'), null)
      if (!meta) continue

      const chapters = await this.listChaptersFromDir(bookDir, meta.chapterOrder)
      const totalWords = chapters.reduce((acc, ch) => acc + ch.wordCount, 0)
      books.push({
        ...meta,
        totalWords,
        chapterCount: chapters.length
      })
    }

    books.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    return books
  }

  async createBook(input: CreateBookInput): Promise<BookMetadata> {
    const config = await this.getConfig()
    await ensureDir(config.libraryPath)

    const id = crypto.randomUUID()
    const baseSlug = slugify(input.title)
    let slug = baseSlug
    let counter = 1
    while (fsSync.existsSync(path.join(config.libraryPath, slug))) {
      counter += 1
      slug = `${baseSlug}-${counter}`
    }

    const bookDir = path.join(config.libraryPath, slug)
    await ensureDir(path.join(bookDir, 'chapters'))
    await ensureDir(path.join(bookDir, 'characters'))
    await ensureDir(path.join(bookDir, 'planning'))
    await ensureDir(path.join(bookDir, 'snapshots'))
    await ensureDir(path.join(bookDir, 'assets'))
    await ensureDir(path.join(bookDir, 'exports'))

    const now = new Date().toISOString()
    const firstChapterId = crypto.randomUUID()
    const firstChapter: Chapter = {
      id: firstChapterId,
      title: input.language === 'en' ? 'Chapter 1' : 'Capítulo 1',
      section: 'body',
      contentHtml: '<p></p>',
      wordCount: 0,
      notes: '',
      updatedAt: now
    }

    const meta: BookMetadata = {
      id,
      slug,
      title: input.title.trim() || 'Sin título',
      subtitle: input.subtitle?.trim() || '',
      author: input.author?.trim() || '',
      language: input.language || config.locale,
      isbn: '',
      publisher: '',
      description: '',
      createdAt: now,
      updatedAt: now,
      wordGoal: input.wordGoal ?? 50000,
      dailyWordGoal: input.dailyWordGoal ?? 1000,
      chapterOrder: [firstChapterId],
      dailyStats: {}
    }

    await writeFileAtomic(path.join(bookDir, 'chapters', `${firstChapterId}.json`), JSON.stringify(firstChapter, null, 2))
    await writeFileAtomic(path.join(bookDir, 'characters', 'characters.json'), JSON.stringify([], null, 2))
    await writeFileAtomic(
      path.join(bookDir, 'characters', 'relationships.json'),
      JSON.stringify({ positions: {}, relationships: [] } satisfies CharacterGraphData, null, 2)
    )
    await writeFileAtomic(path.join(bookDir, 'planning', 'locations.json'), JSON.stringify([], null, 2))
    await writeFileAtomic(path.join(bookDir, 'planning', 'plot.json'), JSON.stringify([], null, 2))
    await writeFileAtomic(path.join(bookDir, 'book.json'), JSON.stringify(meta, null, 2))

    return meta
  }

  async getBook(bookId: string): Promise<BookMetadata> {
    const bookDir = await this.getBookDir(bookId)
    const meta = await readJson<BookMetadata | null>(path.join(bookDir, 'book.json'), null)
    if (!meta) throw new Error(`Book metadata missing: ${bookId}`)
    return meta
  }

  async updateBookMetadata(bookId: string, patch: Partial<BookMetadata>): Promise<BookMetadata> {
    const bookDir = await this.getBookDir(bookId)
    const current = await this.getBook(bookId)
    const next: BookMetadata = {
      ...current,
      ...patch,
      id: current.id,
      slug: current.slug,
      updatedAt: new Date().toISOString()
    }
    await writeFileAtomic(path.join(bookDir, 'book.json'), JSON.stringify(next, null, 2))
    return next
  }

  async deleteBook(bookId: string): Promise<void> {
    const bookDir = await this.getBookDir(bookId)
    await fs.rm(bookDir, { recursive: true, force: true })
  }

  private async listChaptersFromDir(bookDir: string, order: string[]): Promise<Chapter[]> {
    const chaptersDir = path.join(bookDir, 'chapters')
    const files = await fs.readdir(chaptersDir).catch(() => [])
    const map = new Map<string, Chapter>()
    for (const file of files) {
      if (!file.endsWith('.json')) continue
      const ch = await readJson<Chapter | null>(path.join(chaptersDir, file), null)
      if (ch) map.set(ch.id, ch)
    }

    const ordered: Chapter[] = []
    for (const id of order) {
      const ch = map.get(id)
      if (ch) {
        ordered.push(ch)
        map.delete(id)
      }
    }
    for (const remaining of map.values()) {
      ordered.push(remaining)
    }
    return ordered
  }

  async listChapters(bookId: string): Promise<Chapter[]> {
    const bookDir = await this.getBookDir(bookId)
    const meta = await this.getBook(bookId)
    return this.listChaptersFromDir(bookDir, meta.chapterOrder)
  }

  async getChapter(bookId: string, chapterId: string): Promise<Chapter> {
    const bookDir = await this.getBookDir(bookId)
    const ch = await readJson<Chapter | null>(path.join(bookDir, 'chapters', `${chapterId}.json`), null)
    if (!ch) throw new Error(`Chapter not found: ${chapterId}`)
    return ch
  }

  async createChapter(bookId: string, input: CreateChapterInput): Promise<Chapter> {
    const bookDir = await this.getBookDir(bookId)
    const meta = await this.getBook(bookId)
    const now = new Date().toISOString()
    const html = input.contentHtml ?? '<p></p>'
    const chapter: Chapter = {
      id: crypto.randomUUID(),
      title: input.title.trim() || 'Sin título',
      section: input.section,
      contentHtml: html,
      wordCount: countWordsFromHtml(html),
      notes: '',
      updatedAt: now
    }

    await writeFileAtomic(path.join(bookDir, 'chapters', `${chapter.id}.json`), JSON.stringify(chapter, null, 2))
    const nextOrder = [...meta.chapterOrder, chapter.id]
    await this.updateBookMetadata(bookId, { chapterOrder: nextOrder })
    return chapter
  }

  async saveChapter(bookId: string, chapter: Chapter): Promise<{ chapter: Chapter; book: BookMetadata }> {
    const bookDir = await this.getBookDir(bookId)
    const meta = await this.getBook(bookId)
    const prev = await readJson<Chapter | null>(path.join(bookDir, 'chapters', `${chapter.id}.json`), null)

    const newWordCount = countWordsFromHtml(chapter.contentHtml)
    const delta = Math.max(0, newWordCount - (prev?.wordCount ?? 0))
    const now = new Date().toISOString()
    const saved: Chapter = {
      ...chapter,
      wordCount: newWordCount,
      updatedAt: now
    }

    await writeFileAtomic(path.join(bookDir, 'chapters', `${saved.id}.json`), JSON.stringify(saved, null, 2))

    const today = todayKey()
    const nextStats = { ...meta.dailyStats }
    if (delta > 0) {
      nextStats[today] = (nextStats[today] ?? 0) + delta
    }
    const nextOrder = meta.chapterOrder.includes(saved.id) ? meta.chapterOrder : [...meta.chapterOrder, saved.id]
    const updatedBook = await this.updateBookMetadata(bookId, {
      dailyStats: nextStats,
      chapterOrder: nextOrder
    })

    return { chapter: saved, book: updatedBook }
  }

  async deleteChapter(bookId: string, chapterId: string): Promise<BookMetadata> {
    const bookDir = await this.getBookDir(bookId)
    const meta = await this.getBook(bookId)
    await fs.rm(path.join(bookDir, 'chapters', `${chapterId}.json`), { force: true })
    await fs.rm(path.join(bookDir, 'snapshots', chapterId), { recursive: true, force: true })
    const nextOrder = meta.chapterOrder.filter((id) => id !== chapterId)
    return this.updateBookMetadata(bookId, { chapterOrder: nextOrder })
  }

  async reorderChapters(bookId: string, orderedIds: string[]): Promise<BookMetadata> {
    return this.updateBookMetadata(bookId, { chapterOrder: orderedIds })
  }

  // Snapshots
  async listSnapshots(bookId: string, chapterId: string): Promise<ChapterSnapshot[]> {
    const bookDir = await this.getBookDir(bookId)
    const dir = path.join(bookDir, 'snapshots', chapterId)
    const files = await fs.readdir(dir).catch(() => [])
    const list: ChapterSnapshot[] = []
    for (const file of files) {
      if (!file.endsWith('.json')) continue
      const snap = await readJson<ChapterSnapshot | null>(path.join(dir, file), null)
      if (snap) list.push(snap)
    }
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return list
  }

  async createSnapshot(bookId: string, chapterId: string, label: string): Promise<ChapterSnapshot> {
    const bookDir = await this.getBookDir(bookId)
    const chapter = await this.getChapter(bookId, chapterId)
    const now = new Date().toISOString()
    const snapshot: ChapterSnapshot = {
      id: `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      chapterId,
      label: label.trim() || now,
      createdAt: now,
      wordCount: chapter.wordCount,
      contentHtml: chapter.contentHtml,
      contentJson: chapter.contentJson
    }
    await writeFileAtomic(
      path.join(bookDir, 'snapshots', chapterId, `${snapshot.id}.json`),
      JSON.stringify(snapshot, null, 2)
    )
    return snapshot
  }

  async restoreSnapshot(bookId: string, chapterId: string, snapshotId: string): Promise<Chapter> {
    const bookDir = await this.getBookDir(bookId)
    const snap = await readJson<ChapterSnapshot | null>(
      path.join(bookDir, 'snapshots', chapterId, `${snapshotId}.json`),
      null
    )
    if (!snap) throw new Error(`Snapshot not found: ${snapshotId}`)
    const current = await this.getChapter(bookId, chapterId)
    const restored: Chapter = {
      ...current,
      contentHtml: snap.contentHtml,
      contentJson: snap.contentJson,
      wordCount: countWordsFromHtml(snap.contentHtml),
      updatedAt: new Date().toISOString()
    }
    const { chapter } = await this.saveChapter(bookId, restored)
    return chapter
  }

  // Characters & Relationship Graph
  async listCharacters(bookId: string): Promise<Character[]> {
    const bookDir = await this.getBookDir(bookId)
    return readJson<Character[]>(path.join(bookDir, 'characters', 'characters.json'), [])
  }

  async saveCharacter(bookId: string, character: Character): Promise<Character> {
    const bookDir = await this.getBookDir(bookId)
    const list = await this.listCharacters(bookId)
    const saved: Character = {
      ...character,
      id: character.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString()
    }
    const idx = list.findIndex((c) => c.id === saved.id)
    if (idx >= 0) {
      list[idx] = saved
    } else {
      list.push(saved)
    }
    await writeFileAtomic(path.join(bookDir, 'characters', 'characters.json'), JSON.stringify(list, null, 2))
    return saved
  }

  async deleteCharacter(bookId: string, characterId: string): Promise<void> {
    const bookDir = await this.getBookDir(bookId)
    const list = await this.listCharacters(bookId)
    const filtered = list.filter((c) => c.id !== characterId)
    await writeFileAtomic(path.join(bookDir, 'characters', 'characters.json'), JSON.stringify(filtered, null, 2))

    const graph = await this.getCharacterGraph(bookId)
    const nextPositions = { ...graph.positions }
    delete nextPositions[characterId]
    const nextRelationships = graph.relationships.filter(
      (r) => r.sourceId !== characterId && r.targetId !== characterId
    )
    await this.saveCharacterGraph(bookId, {
      positions: nextPositions,
      relationships: nextRelationships
    })
  }

  async getCharacterGraph(bookId: string): Promise<CharacterGraphData> {
    const bookDir = await this.getBookDir(bookId)
    return readJson<CharacterGraphData>(path.join(bookDir, 'characters', 'relationships.json'), {
      positions: {},
      relationships: []
    })
  }

  async saveCharacterGraph(bookId: string, graph: CharacterGraphData): Promise<CharacterGraphData> {
    const bookDir = await this.getBookDir(bookId)
    await writeFileAtomic(path.join(bookDir, 'characters', 'relationships.json'), JSON.stringify(graph, null, 2))
    return graph
  }

  // Planning: Locations & Plot
  async listLocations(bookId: string): Promise<LocationCard[]> {
    const bookDir = await this.getBookDir(bookId)
    return readJson<LocationCard[]>(path.join(bookDir, 'planning', 'locations.json'), [])
  }

  async saveLocation(bookId: string, card: LocationCard): Promise<LocationCard> {
    const bookDir = await this.getBookDir(bookId)
    const list = await this.listLocations(bookId)
    const saved: LocationCard = {
      ...card,
      id: card.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString()
    }
    const idx = list.findIndex((c) => c.id === saved.id)
    if (idx >= 0) list[idx] = saved
    else list.push(saved)
    await writeFileAtomic(path.join(bookDir, 'planning', 'locations.json'), JSON.stringify(list, null, 2))
    return saved
  }

  async deleteLocation(bookId: string, id: string): Promise<void> {
    const bookDir = await this.getBookDir(bookId)
    const list = await this.listLocations(bookId)
    const filtered = list.filter((c) => c.id !== id)
    await writeFileAtomic(path.join(bookDir, 'planning', 'locations.json'), JSON.stringify(filtered, null, 2))
  }

  async listPlotCards(bookId: string): Promise<PlotCard[]> {
    const bookDir = await this.getBookDir(bookId)
    const cards = await readJson<PlotCard[]>(path.join(bookDir, 'planning', 'plot.json'), [])
    return cards.sort((a, b) => a.order - b.order)
  }

  async savePlotCard(bookId: string, card: PlotCard): Promise<PlotCard> {
    const bookDir = await this.getBookDir(bookId)
    const list = await this.listPlotCards(bookId)
    const saved: PlotCard = {
      ...card,
      id: card.id || crypto.randomUUID(),
      updatedAt: new Date().toISOString()
    }
    const idx = list.findIndex((c) => c.id === saved.id)
    if (idx >= 0) list[idx] = saved
    else list.push(saved)
    await writeFileAtomic(path.join(bookDir, 'planning', 'plot.json'), JSON.stringify(list, null, 2))
    return saved
  }

  async deletePlotCard(bookId: string, id: string): Promise<void> {
    const bookDir = await this.getBookDir(bookId)
    const list = await this.listPlotCards(bookId)
    const filtered = list.filter((c) => c.id !== id)
    await writeFileAtomic(path.join(bookDir, 'planning', 'plot.json'), JSON.stringify(filtered, null, 2))
  }

  // Assets
  async saveAssetFromFile(bookId: string, sourcePath: string, prefix: string): Promise<string> {
    const buffer = await fs.readFile(sourcePath)
    const ext = path.extname(sourcePath).toLowerCase() || '.png'
    return this.saveAssetFromBuffer(bookId, buffer, ext, prefix)
  }

  async saveAssetFromBuffer(bookId: string, buffer: Buffer, ext: string, prefix: string): Promise<string> {
    const bookDir = await this.getBookDir(bookId)
    const safeExt = ext.startsWith('.') ? ext : `.${ext}`
    const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, '') || 'asset'
    const filename = `${safePrefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}${safeExt}`
    await writeFileAtomic(path.join(bookDir, 'assets', filename), buffer)
    return filename
  }

  async getAssetPath(bookId: string, filename: string): Promise<string> {
    if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      throw new Error('Invalid asset filename')
    }
    const bookDir = await this.getBookDir(bookId)
    return path.join(bookDir, 'assets', filename)
  }
}
