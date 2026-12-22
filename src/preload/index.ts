import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppConfig,
  BookMetadata,
  Chapter,
  Character,
  CharacterGraphData,
  CreateBookInput,
  CreateChapterInput,
  ExportOptions,
  LocationCard,
  MiLibroApi,
  PlotCard
} from '@shared/types'

const api: MiLibroApi = {
  config: {
    get: () => ipcRenderer.invoke('config:get'),
    update: (patch: Partial<AppConfig>) => ipcRenderer.invoke('config:update', patch)
  },
  books: {
    list: () => ipcRenderer.invoke('books:list'),
    create: (input: CreateBookInput) => ipcRenderer.invoke('books:create', input),
    get: (bookId: string) => ipcRenderer.invoke('books:get', bookId),
    update: (bookId: string, patch: Partial<BookMetadata>) => ipcRenderer.invoke('books:update', bookId, patch),
    delete: (bookId: string) => ipcRenderer.invoke('books:delete', bookId),
    uploadCover: (bookId: string) => ipcRenderer.invoke('books:uploadCover', bookId)
  },
  chapters: {
    list: (bookId: string) => ipcRenderer.invoke('chapters:list', bookId),
    create: (bookId: string, input: CreateChapterInput) => ipcRenderer.invoke('chapters:create', bookId, input),
    save: (bookId: string, chapter: Chapter) => ipcRenderer.invoke('chapters:save', bookId, chapter),
    delete: (bookId: string, chapterId: string) => ipcRenderer.invoke('chapters:delete', bookId, chapterId),
    reorder: (bookId: string, orderedIds: string[]) => ipcRenderer.invoke('chapters:reorder', bookId, orderedIds),
    insertImage: (bookId: string) => ipcRenderer.invoke('chapters:insertImage', bookId)
  },
  snapshots: {
    list: (bookId: string, chapterId: string) => ipcRenderer.invoke('snapshots:list', bookId, chapterId),
    create: (bookId: string, chapterId: string, label: string) =>
      ipcRenderer.invoke('snapshots:create', bookId, chapterId, label),
    restore: (bookId: string, chapterId: string, snapshotId: string) =>
      ipcRenderer.invoke('snapshots:restore', bookId, chapterId, snapshotId)
  },
  characters: {
    list: (bookId: string) => ipcRenderer.invoke('characters:list', bookId),
    save: (bookId: string, character: Character) => ipcRenderer.invoke('characters:save', bookId, character),
    delete: (bookId: string, characterId: string) => ipcRenderer.invoke('characters:delete', bookId, characterId),
    uploadAvatar: (bookId: string) => ipcRenderer.invoke('characters:uploadAvatar', bookId),
    getGraph: (bookId: string) => ipcRenderer.invoke('characters:getGraph', bookId),
    saveGraph: (bookId: string, graph: CharacterGraphData) => ipcRenderer.invoke('characters:saveGraph', bookId, graph)
  },
  planning: {
    listLocations: (bookId: string) => ipcRenderer.invoke('planning:listLocations', bookId),
    saveLocation: (bookId: string, card: LocationCard) => ipcRenderer.invoke('planning:saveLocation', bookId, card),
    deleteLocation: (bookId: string, id: string) => ipcRenderer.invoke('planning:deleteLocation', bookId, id),
    listPlotCards: (bookId: string) => ipcRenderer.invoke('planning:listPlotCards', bookId),
    savePlotCard: (bookId: string, card: PlotCard) => ipcRenderer.invoke('planning:savePlotCard', bookId, card),
    deletePlotCard: (bookId: string, id: string) => ipcRenderer.invoke('planning:deletePlotCard', bookId, id)
  },
  import: {
    fileAsBook: () => ipcRenderer.invoke('import:fileAsBook'),
    fileAsChapters: (bookId: string) => ipcRenderer.invoke('import:fileAsChapters', bookId)
  },
  export: {
    previewHtml: (bookId: string, options: ExportOptions) => ipcRenderer.invoke('export:previewHtml', bookId, options),
    book: (bookId: string, options: ExportOptions) => ipcRenderer.invoke('export:book', bookId, options),
    showInFolder: (filePath: string) => ipcRenderer.invoke('export:showInFolder', filePath)
  }
}

contextBridge.exposeInMainWorld('milibro', api)
