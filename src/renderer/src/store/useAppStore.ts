import { create } from 'zustand'
import type {
  AppConfig,
  BookMetadata,
  BookSummary,
  Chapter,
  ChapterSection,
  Character,
  CharacterGraphData,
  CreateBookInput,
  EditorFont,
  Locale,
  LocationCard,
  PlotCard,
  UiTheme
} from '@shared/types'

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

  init: () => Promise<void>
  setLocale: (locale: Locale) => Promise<void>
  setTheme: (uiTheme: UiTheme) => Promise<void>
  setEditorFont: (editorFont: EditorFont) => Promise<void>
  setEditorFontSize: (editorFontSize: number) => Promise<void>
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
    editorFontSize: 18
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

  init: async () => {
    const config = await window.milibro.config.get()
    document.documentElement.setAttribute('data-theme', config.uiTheme)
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
      plotCards
    })
  },

  closeBook: async () => {
    set({
      activeBook: null,
      chapters: [],
      activeChapterId: null,
      focusMode: false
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
      return {
        characters: exists
          ? state.characters.map((c) => (c.id === saved.id ? saved : c))
          : [...state.characters, saved]
      }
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

  saveLocation: async (card) => {
    const activeBook = get().activeBook
    if (!activeBook) return
    const saved = await window.milibro.planning.saveLocation(activeBook.id, card)
    set((state) => {
      const exists = state.locations.some((l) => l.id === saved.id)
      return {
        locations: exists
          ? state.locations.map((l) => (l.id === saved.id ? saved : l))
          : [...state.locations, saved]
      }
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
