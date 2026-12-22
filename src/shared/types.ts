export type Locale = 'es' | 'en'
export type UiTheme = 'light' | 'dark' | 'sepia'
export type EditorFont = 'serif' | 'sans' | 'mono'
export type ChapterSection = 'front' | 'body' | 'back'

export interface BookMetadata {
  id: string
  slug: string
  title: string
  subtitle: string
  author: string
  language: string
  isbn: string
  publisher: string
  description: string
  coverAsset?: string
  createdAt: string
  updatedAt: string
  wordGoal: number
  dailyWordGoal: number
  chapterOrder: string[]
  dailyStats: Record<string, number>
  ignoredCharacterNames?: string[]
}

export interface BookSummary extends BookMetadata {
  totalWords: number
  chapterCount: number
}

export interface Chapter {
  id: string
  title: string
  section: ChapterSection
  contentHtml: string
  contentJson?: unknown
  wordCount: number
  notes: string
  updatedAt: string
}

export type CharacterRole = 'protagonist' | 'antagonist' | 'supporting' | 'minor'

export interface Character {
  id: string
  name: string
  alias: string
  role: CharacterRole
  age: string
  appearance: string
  personality: string
  biography: string
  arc: string
  notes: string
  tags: string[]
  avatarAsset?: string
  color: string
  updatedAt: string
}

export type RelationshipType = 'family' | 'ally' | 'romance' | 'rival' | 'mentor' | 'custom'

export interface CharacterRelationship {
  id: string
  sourceId: string
  targetId: string
  type: RelationshipType
  label: string
  bidirectional: boolean
  notes: string
}

export interface CharacterGraphData {
  positions: Record<string, { x: number; y: number }>
  relationships: CharacterRelationship[]
}

export interface LocationCard {
  id: string
  name: string
  category: string
  summary: string
  details: string
  tags: string[]
  updatedAt: string
}

export type PlotStatus = 'idea' | 'draft' | 'written' | 'revised'

export interface PlotCard {
  id: string
  title: string
  act: string
  status: PlotStatus
  summary: string
  linkedChapterId?: string
  order: number
  updatedAt: string
}

export interface ChapterSnapshot {
  id: string
  chapterId: string
  label: string
  createdAt: string
  wordCount: number
  contentHtml: string
  contentJson?: unknown
}

export type ExportFormat = 'epub' | 'pdf' | 'docx' | 'md' | 'html'
export type EditorialTemplate = 'classic' | 'modern' | 'novel'
export type TrimSize = '5x8' | '5.5x8.5' | '6x9' | 'a5' | 'a4'

export interface ExportOptions {
  format: ExportFormat
  template: EditorialTemplate
  trimSize: TrimSize
  fontSize: number
  includeToc: boolean
  dropCaps: boolean
  includeFrontMatter: boolean
  includeBackMatter: boolean
}

export type AiProvider = 'none' | 'ollama' | 'openai' | 'gemini'

export interface AiAutocompleteConfig {
  provider: AiProvider
  baseUrl: string
  model: string
  apiKey: string
  autoTriggerOnPause: boolean
}

export type AutocompleteCategory = 'character' | 'location' | 'manuscript' | 'vocab'

export interface AutocompleteSuggestion {
  text: string
  suffix: string
  category: AutocompleteCategory
}

export interface AppConfig {
  libraryPath: string
  locale: Locale
  uiTheme: UiTheme
  editorFont: EditorFont
  editorFontSize: number
  autoAnalyzeCharacters?: boolean
  spellcheckEnabled?: boolean
  autocompleteEnabled?: boolean
  aiAutocomplete?: AiAutocompleteConfig
  customDictionary?: string[]
}

export interface CreateBookInput {
  title: string
  subtitle?: string
  author?: string
  language?: string
  wordGoal?: number
  dailyWordGoal?: number
}

export interface CreateChapterInput {
  title: string
  section: ChapterSection
  contentHtml?: string
}

export interface ExportResult {
  success: boolean
  canceled?: boolean
  filePath?: string
  error?: string
}

export interface ImportBookResult {
  canceled?: boolean
  book?: BookMetadata
  chapters?: Chapter[]
  error?: string
}

export interface ImportChaptersResult {
  canceled?: boolean
  chapters?: Chapter[]
  error?: string
}

export interface MiLibroApi {
  config: {
    get: () => Promise<AppConfig>
    update: (patch: Partial<AppConfig>) => Promise<AppConfig>
  }
  books: {
    list: () => Promise<BookSummary[]>
    create: (input: CreateBookInput) => Promise<BookMetadata>
    get: (bookId: string) => Promise<BookMetadata>
    update: (bookId: string, patch: Partial<BookMetadata>) => Promise<BookMetadata>
    delete: (bookId: string) => Promise<void>
    uploadCover: (bookId: string) => Promise<string | null>
  }
  chapters: {
    list: (bookId: string) => Promise<Chapter[]>
    create: (bookId: string, input: CreateChapterInput) => Promise<Chapter>
    save: (bookId: string, chapter: Chapter) => Promise<{ chapter: Chapter; book: BookMetadata }>
    delete: (bookId: string, chapterId: string) => Promise<BookMetadata>
    reorder: (bookId: string, orderedIds: string[]) => Promise<BookMetadata>
    insertImage: (bookId: string) => Promise<string | null>
  }
  snapshots: {
    list: (bookId: string, chapterId: string) => Promise<ChapterSnapshot[]>
    create: (bookId: string, chapterId: string, label: string) => Promise<ChapterSnapshot>
    restore: (bookId: string, chapterId: string, snapshotId: string) => Promise<Chapter>
  }
  characters: {
    list: (bookId: string) => Promise<Character[]>
    save: (bookId: string, character: Character) => Promise<Character>
    delete: (bookId: string, characterId: string) => Promise<void>
    uploadAvatar: (bookId: string) => Promise<string | null>
    getGraph: (bookId: string) => Promise<CharacterGraphData>
    saveGraph: (bookId: string, graph: CharacterGraphData) => Promise<CharacterGraphData>
  }
  planning: {
    listLocations: (bookId: string) => Promise<LocationCard[]>
    saveLocation: (bookId: string, card: LocationCard) => Promise<LocationCard>
    deleteLocation: (bookId: string, id: string) => Promise<void>
    listPlotCards: (bookId: string) => Promise<PlotCard[]>
    savePlotCard: (bookId: string, card: PlotCard) => Promise<PlotCard>
    deletePlotCard: (bookId: string, id: string) => Promise<void>
  }
  import: {
    fileAsBook: () => Promise<ImportBookResult>
    fileAsChapters: (bookId: string) => Promise<ImportChaptersResult>
  }
  export: {
    previewHtml: (bookId: string, options: ExportOptions) => Promise<string>
    book: (bookId: string, options: ExportOptions) => Promise<ExportResult>
    showInFolder: (filePath: string) => Promise<void>
  }
  spellcheck: {
    setEnabled: (enabled: boolean) => Promise<void>
    addWords: (words: string[]) => Promise<void>
    checkWords: (words: string[], locale: Locale) => Promise<string[]>
    suggest: (word: string, locale: Locale) => Promise<string[]>
    addWord: (word: string) => Promise<void>
  }
  ai: {
    complete: (payload: {
      contextBefore: string
      bookTitle: string
      language: string
    }) => Promise<{ suggestion: string; error?: string }>
  }
}

export interface SuggestedCharacter {
  name: string
  count: number
  chapters: Array<{ id: string; title: string }>
  suggestedRole: CharacterRole
  sampleContext: string
  score: number
}

export interface SuggestedRelationship {
  key: string
  sourceName: string
  targetName: string
  sourceId?: string
  targetId?: string
  type: RelationshipType
  label: string
  evidence: string
  occurrences: number
}

export interface ManuscriptAnalysisResult {
  suggestedCharacters: SuggestedCharacter[]
  suggestedRelationships: SuggestedRelationship[]
}
