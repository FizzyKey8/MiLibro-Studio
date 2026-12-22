import { create } from 'zustand'
import { analyzeManuscript as runManuscriptAnalysis } from '@shared/characterAnalyzer'
import type {
  AiAutocompleteConfig,
  AppConfig,
  BookMetadata,
  BookSummary,
  Chapter,
  ChapterSection,
  Character,
  CharacterGraphData,
  CharacterRole,
  CreateBookInput,
  EditorFont,
  Locale,
  LocationCard,
  ManuscriptAnalysisResult,
  PlotCard,
  SuggestedCharacter,
  SuggestedRelationship,
  UiTheme
} from '@shared/types'

function syncSpellcheckWords(characters: Character[], locations: LocationCard[]): void {
  const words: string[] = []
  for (const c of characters) {
    if (c.name) words.push(c.name)
    if (c.alias) words.push(c.alias)
  }
  for (const l of locations) {
    if (l.name) words.push(l.name)
  }
  if (words.length > 0) {
    window.milibro.spellcheck.addWords(words).catch(() => {})
  }
}

const ROLE_COLORS: Record<CharacterRole, string> = {
  protagonist: '#0f766e',
  antagonist: '#dc2626',
  supporting: '#2563eb',
  minor: '#6b7280'
}

let analyzeTimer: ReturnType<typeof setTimeout> | null = null

export type StudioTab = 'manuscript' | 'characters' | 'planning' | 'goals' | 'export'
export type SaveStatus = 'saved' | 'saving' | 'dirty'

interface AppState {
  config: AppConfig
  books: BookSummary[]
  loadingBooks: boolean
  activeBook: BookMetadata | null
  chapters: Chapter[]
  activeChapterId: string | null
  activeTab: StudioTab
  focusMode: boolean
  saveStatus: SaveStatus

  characters: Character[]
  characterGraph: CharacterGraphData
  locations: LocationCard[]
  plotCards: PlotCard[]
  analysisResult: ManuscriptAnalysisResult | null
  dismissedRelationshipKeys: string[]

  init: () => Promise<void>
  setLocale: (locale: Locale) => Promise<void>
  setTheme: (uiTheme: UiTheme) => Promise<void>
  setEditorFont: (editorFont: EditorFont) => Promise<void>
  setEditorFontSize: (editorFontSize: number) => Promise<void>
  setAutoAnalyzeCharacters: (enabled: boolean) => Promise<void>
  setSpellcheckEnabled: (enabled: boolean) => Promise<void>
  setAutocompleteEnabled: (enabled: boolean) => Promise<void>
  setAiAutocompleteConfig: (aiConfig: AiAutocompleteConfig) => Promise<void>
  setActiveTab: (tab: StudioTab) => void
  setFocusMode: (focus: boolean) => void
  setSaveStatus: (status: SaveStatus) => void

  refreshBooks: () => Promise<void>
  createBook: (input: CreateBookInput) => Promise<void>
  openBook: (bookId: string) => Promise<void>
  closeBook: () => Promise<void>
  updateActiveBook: (patch: Partial<BookMetadata>) => Promise<void>
  deleteBook: (bookId: string) => Promise<void>
  uploadCover: () => Promise<void>

  importFileAsBook: () => Promise<{ error?: string }>
  importFileAsChapters: () => Promise<{ error?: string }>

  selectChapter: (chapterId: string) => void
  createChapter: (title: string, section: ChapterSection) => Promise<void>
  saveChapter: (chapter: Chapter) => Promise<void>
  deleteChapter: (chapterId: string) => Promise<void>
  reorderChapters: (orderedIds: string[]) => Promise<void>
  duplicateChapter: (chapterId: string) => Promise<void>
  restoreChapterFromSnapshot: (chapter: Chapter) => void

  saveCharacter: (character: Character) => Promise<Character>
  deleteCharacter: (characterId: string) => Promise<void>
  saveCharacterGraph: (graph: CharacterGraphData) => Promise<void>

  analyzeManuscript: () => ManuscriptAnalysisResult | null
  acceptSuggestedCharacter: (suggestion: SuggestedCharacter) => Promise<Character | null>
  dismissSuggestedCharacter: (name: string) => Promise<void>
  acceptSuggestedRelationship: (suggestion: SuggestedRelationship) => Promise<void>
  dismissSuggestedRelationship: (key: string) => void
  acceptAllSuggestions: () => Promise<void>

  saveLocation: (card: LocationCard) => Promise<void>
  deleteLocation: (id: string) => Promise<void>
  savePlotCard: (card: PlotCard) => Promise<void>
  deletePlotCard: (id: string) => Promise<void>
}

export const useAppStore = create<AppState>((set, get) => ({
  config: {
    libraryPath: '',
    locale: 'es',
    uiTheme: 'light',
    editorFont: 'serif',
    editorFontSize: 18,
    autoAnalyzeCharacters: true,
    spellcheckEnabled: true,
    autocompleteEnabled: true,
    aiAutocomplete: {
      provider: 'none',
      baseUrl: 'http://localhost:11434',
      model: 'llama3.2',
      apiKey: '',
      autoTriggerOnPause: false
    }
  },
  books: [],
  loadingBooks: true,
  activeBook: null,
  chapters: [],
  activeChapterId: null,
  activeTab: 'manuscript',
  focusMode: false,
  saveStatus: 'saved',
  characters: [],
  characterGraph: { positions: {}, relationships: [] },
  locations: [],
  plotCards: [],
  analysisResult: null,
  dismissedRelationshipKeys: [],

  init: async () => {
    const config = await window.milibro.config.get()
    document.documentElement.setAttribute('data-theme', config.uiTheme)
    window.milibro.spellcheck.setEnabled(config.spellcheckEnabled !== false).catch(() => {})
    const books = await window.milibro.books.list()
    set({ config, books, loadingBooks: false })
  },

  setLocale: async (locale) => {
    const config = await window.milibro.config.update({ locale })
    set({ config })
  },

  setTheme: async (uiTheme) => {
    document.documentElement.setAttribute('data-theme', uiTheme)
    const config = await window.milibro.config.update({ uiTheme })
    set({ config })
  },

  setEditorFont: async (editorFont) => {
    const config = await window.milibro.config.update({ editorFont })
    set({ config })
  },

  setEditorFontSize: async (editorFontSize) => {
    const config = await window.milibro.config.update({ editorFontSize })
    set({ config })
  },

  setAutoAnalyzeCharacters: async (enabled) => {
    const config = await window.milibro.config.update({ autoAnalyzeCharacters: enabled })
    set({ config })
    if (enabled && get().activeBook) {
      get().analyzeManuscript()
    }
  },

  setSpellcheckEnabled: async (enabled) => {
    const config = await window.milibro.config.update({ spellcheckEnabled: enabled })
    await window.milibro.spellcheck.setEnabled(enabled)
    set({ config })
  },

  setAutocompleteEnabled: async (enabled) => {
    const config = await window.milibro.config.update({ autocompleteEnabled: enabled })
    set({ config })
  },

  setAiAutocompleteConfig: async (aiAutocomplete) => {
    const config = await window.milibro.config.update({ aiAutocomplete })
    set({ config })
  },

  setActiveTab: (activeTab) => set({ activeTab }),
  setFocusMode: (focusMode) => set({ focusMode }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),

  refreshBooks: async () => {
    const books = await window.milibro.books.list()
    set({ books })
  },

  createBook: async (input) => {
    const book = await window.milibro.books.create(input)
    await get().refreshBooks()
    await get().openBook(book.id)
  },

  openBook: async (bookId) => {
    const [book, chapters, characters, characterGraph, locations, plotCards] = await Promise.all([
      window.milibro.books.get(bookId),
      window.milibro.chapters.list(bookId),
      window.milibro.characters.list(bookId),
      window.milibro.characters.getGraph(bookId),
      window.milibro.planning.listLocations(bookId),
      window.milibro.planning.listPlotCards(bookId)
    ])
    set({
      activeBook: book,
      chapters,
      activeChapterId: chapters[0]?.id ?? null,
      activeTab: 'manuscript',
      focusMode: false,
      saveStatus: 'saved',
      characters,
      characterGraph,
      locations,
      plotCards,
      analysisResult: null,
      dismissedRelationshipKeys: []
    })
    if (get().config.autoAnalyzeCharacters !== false) {
      get().analyzeManuscript()
    }
    syncSpellcheckWords(characters, locations)
  },

  closeBook: async () => {
    if (analyzeTimer) clearTimeout(analyzeTimer)
    set({
      activeBook: null,
      chapters: [],
      activeChapterId: null,
      focusMode: false,
      analysisResult: null,
      dismissedRelationshipKeys: []
    })
    await get().refreshBooks()
  },

  updateActiveBook: async (patch) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    const updated = await window.milibro.books.update(activeBook.id, patch)
    set({ activeBook: updated })
  },

  deleteBook: async (bookId) => {
    await window.milibro.books.delete(bookId)
    if (get().activeBook?.id === bookId) {
      set({ activeBook: null, chapters: [], activeChapterId: null })
    }
    await get().refreshBooks()
  },

  uploadCover: async () => {
    const activeBook = get().activeBook
    if (!activeBook) return
    const filename = await window.milibro.books.uploadCover(activeBook.id)
    if (filename) {
      const updated = await window.milibro.books.get(activeBook.id)
      set({ activeBook: updated })
    }
  },

  importFileAsBook: async () => {
    const res = await window.milibro.import.fileAsBook()
    if (res.canceled) return {}
    if (res.error) return { error: res.error }
    if (res.book) {
      await get().refreshBooks()
      await get().openBook(res.book.id)
    }
    return {}
  },

  importFileAsChapters: async () => {
    const activeBook = get().activeBook
    if (!activeBook) return {}
    const res = await window.milibro.import.fileAsChapters(activeBook.id)
    if (res.canceled) return {}
    if (res.error) return { error: res.error }
    const chapters = await window.milibro.chapters.list(activeBook.id)
    const book = await window.milibro.books.get(activeBook.id)
    set({
      activeBook: book,
      chapters,
      activeChapterId: res.chapters?.[0]?.id ?? get().activeChapterId
    })
    return {}
  },

  selectChapter: (chapterId) => set({ activeChapterId: chapterId }),

  createChapter: async (title, section) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    const chapter = await window.milibro.chapters.create(activeBook.id, { title, section })
    const chapters = await window.milibro.chapters.list(activeBook.id)
    const book = await window.milibro.books.get(activeBook.id)
    set({ activeBook: book, chapters, activeChapterId: chapter.id })
  },

  saveChapter: async (chapter) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    set({ saveStatus: 'saving' })
    const { chapter: saved, book } = await window.milibro.chapters.save(activeBook.id, chapter)
    set((state) => ({
      activeBook: book,
      chapters: state.chapters.map((c) => (c.id === saved.id ? saved : c)),
      saveStatus: 'saved'
    }))
    if (get().config.autoAnalyzeCharacters !== false) {
      if (analyzeTimer) clearTimeout(analyzeTimer)
      analyzeTimer = setTimeout(() => {
        get().analyzeManuscript()
      }, 900)
    }
  },

  deleteChapter: async (chapterId) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    const book = await window.milibro.chapters.delete(activeBook.id, chapterId)
    const chapters = await window.milibro.chapters.list(activeBook.id)
    const currentId = get().activeChapterId
    set({
      activeBook: book,
      chapters,
      activeChapterId: currentId === chapterId ? chapters[0]?.id ?? null : currentId
    })
  },

  reorderChapters: async (orderedIds) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    const book = await window.milibro.chapters.reorder(activeBook.id, orderedIds)
    const chapters = await window.milibro.chapters.list(activeBook.id)
    set({ activeBook: book, chapters })
  },

  duplicateChapter: async (chapterId) => {
    const activeBook = get().activeBook
    const target = get().chapters.find((c) => c.id === chapterId)
    if (!activeBook || !target) return
    const created = await window.milibro.chapters.create(activeBook.id, {
      title: `${target.title} (copia)`,
      section: target.section,
      contentHtml: target.contentHtml
    })
    const chapters = await window.milibro.chapters.list(activeBook.id)
    const book = await window.milibro.books.get(activeBook.id)
    set({ activeBook: book, chapters, activeChapterId: created.id })
  },

  restoreChapterFromSnapshot: (chapter) => {
    set((state) => ({
      chapters: state.chapters.map((c) => (c.id === chapter.id ? chapter : c))
    }))
  },

  saveCharacter: async (character) => {
    const activeBook = get().activeBook
    if (!activeBook) throw new Error('No active book')
    const saved = await window.milibro.characters.save(activeBook.id, character)
    set((state) => {
      const exists = state.characters.some((c) => c.id === saved.id)
      const nextChars = exists
        ? state.characters.map((c) => (c.id === saved.id ? saved : c))
        : [...state.characters, saved]
      syncSpellcheckWords(nextChars, state.locations)
      return { characters: nextChars }
    })
    return saved
  },

  deleteCharacter: async (characterId) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    await window.milibro.characters.delete(activeBook.id, characterId)
    const graph = await window.milibro.characters.getGraph(activeBook.id)
    set((state) => ({
      characters: state.characters.filter((c) => c.id !== characterId),
      characterGraph: graph
    }))
  },

  saveCharacterGraph: async (graph) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    const saved = await window.milibro.characters.saveGraph(activeBook.id, graph)
    set({ characterGraph: saved })
  },

  analyzeManuscript: () => {
    const { activeBook, chapters, characters, characterGraph, config, dismissedRelationshipKeys } = get()
    if (!activeBook) return null
    const raw = runManuscriptAnalysis(
      chapters,
      characters,
      characterGraph,
      activeBook.ignoredCharacterNames ?? [],
      config.locale
    )
    const dismissedSet = new Set(dismissedRelationshipKeys)
    const result: ManuscriptAnalysisResult = {
      suggestedCharacters: raw.suggestedCharacters,
      suggestedRelationships: raw.suggestedRelationships.filter((r) => !dismissedSet.has(r.key))
    }
    set({ analysisResult: result })
    return result
  },

  acceptSuggestedCharacter: async (suggestion) => {
    const { activeBook, saveCharacter } = get()
    if (!activeBook) return null
    const notePrefix = get().config.locale === 'en' ? 'Detected in manuscript: ' : 'Detectado en el manuscrito: '
    const created = await saveCharacter({
      id: '',
      name: suggestion.name,
      alias: '',
      role: suggestion.suggestedRole,
      age: '',
      appearance: '',
      personality: '',
      biography: '',
      arc: '',
      notes: suggestion.sampleContext ? `${notePrefix}"${suggestion.sampleContext}"` : '',
      tags: ['auto'],
      color: ROLE_COLORS[suggestion.suggestedRole] ?? ROLE_COLORS.supporting,
      updatedAt: new Date().toISOString()
    })
    get().analyzeManuscript()
    return created
  },

  dismissSuggestedCharacter: async (name) => {
    const { activeBook, updateActiveBook } = get()
    if (!activeBook) return
    const current = activeBook.ignoredCharacterNames ?? []
    if (!current.some((n) => n.toLowerCase() === name.toLowerCase())) {
      await updateActiveBook({ ignoredCharacterNames: [...current, name] })
    }
    get().analyzeManuscript()
  },

  acceptSuggestedRelationship: async (suggestion) => {
    const { activeBook, characterGraph, saveCharacterGraph, saveCharacter } = get()
    if (!activeBook) return

    const ensureCharacterId = async (name: string, knownId?: string): Promise<string> => {
      if (knownId) return knownId
      const existing = get().characters.find((c) => c.name.toLowerCase() === name.toLowerCase())
      if (existing) return existing.id
      const created = await saveCharacter({
        id: '',
        name,
        alias: '',
        role: 'supporting',
        age: '',
        appearance: '',
        personality: '',
        biography: '',
        arc: '',
        notes: '',
        tags: ['auto'],
        color: ROLE_COLORS.supporting,
        updatedAt: new Date().toISOString()
      })
      return created.id
    }

    const sourceId = await ensureCharacterId(suggestion.sourceName, suggestion.sourceId)
    const targetId = await ensureCharacterId(suggestion.targetName, suggestion.targetId)
    if (sourceId === targetId) return

    const alreadyExists = characterGraph.relationships.some(
      (r) =>
        (r.sourceId === sourceId && r.targetId === targetId) ||
        (r.sourceId === targetId && r.targetId === sourceId)
    )
    if (!alreadyExists) {
      await saveCharacterGraph({
        ...characterGraph,
        relationships: [
          ...characterGraph.relationships,
          {
            id: `rel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sourceId,
            targetId,
            type: suggestion.type,
            label: suggestion.label,
            bidirectional: true,
            notes: suggestion.evidence
          }
        ]
      })
    }
    get().analyzeManuscript()
  },

  dismissSuggestedRelationship: (key) => {
    set((state) => ({
      dismissedRelationshipKeys: [...state.dismissedRelationshipKeys, key],
      analysisResult: state.analysisResult
        ? {
            ...state.analysisResult,
            suggestedRelationships: state.analysisResult.suggestedRelationships.filter((r) => r.key !== key)
          }
        : null
    }))
  },

  acceptAllSuggestions: async () => {
    const result = get().analysisResult ?? get().analyzeManuscript()
    if (!result) return

    for (const ch of result.suggestedCharacters) {
      await get().acceptSuggestedCharacter(ch)
    }
    // Re-read latest relationship suggestions after characters are created
    const updated = get().analyzeManuscript()
    if (!updated) return
    for (const rel of updated.suggestedRelationships) {
      await get().acceptSuggestedRelationship(rel)
    }
  },

  saveLocation: async (card) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    const saved = await window.milibro.planning.saveLocation(activeBook.id, card)
    set((state) => {
      const exists = state.locations.some((l) => l.id === saved.id)
      const nextLocs = exists
        ? state.locations.map((l) => (l.id === saved.id ? saved : l))
        : [...state.locations, saved]
      syncSpellcheckWords(state.characters, nextLocs)
      return { locations: nextLocs }
    })
  },

  deleteLocation: async (id) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    await window.milibro.planning.deleteLocation(activeBook.id, id)
    set((state) => ({ locations: state.locations.filter((l) => l.id !== id) }))
  },

  savePlotCard: async (card) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    const saved = await window.milibro.planning.savePlotCard(activeBook.id, card)
    set((state) => {
      const exists = state.plotCards.some((p) => p.id === saved.id)
      const next = exists
        ? state.plotCards.map((p) => (p.id === saved.id ? saved : p))
        : [...state.plotCards, saved]
      return { plotCards: next.sort((a, b) => a.order - b.order) }
    })
  },

  deletePlotCard: async (id) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    await window.milibro.planning.deletePlotCard(activeBook.id, id)
    set((state) => ({ plotCards: state.plotCards.filter((p) => p.id !== id) }))
  }
}))
