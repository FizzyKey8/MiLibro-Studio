import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, shell } from 'electron'
import path from 'path'
import fs from 'fs/promises'
import { pathToFileURL } from 'url'
import { StorageService } from './services/storage'
import { importDocument } from './services/importers'
import { buildBookHtmlDocument } from './services/templates'
import { exportToEpub } from './services/exporters/epub'
import { exportToPdf } from './services/exporters/pdf'
import { exportToDocx, exportToHtml, exportToMarkdown } from './services/exporters/other'
import { requestAiCompletion } from './services/aiAutocomplete'
import { SpellcheckService } from './services/spellcheck'
import type {
  AppConfig,
  BookMetadata,
  Chapter,
  Character,
  CharacterGraphData,
  CreateBookInput,
  CreateChapterInput,
  ExportOptions,
  Locale,
  LocationCard,
  PlotCard
} from '@shared/types'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'milibro-asset',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true
    }
  }
])

let mainWindow: BrowserWindow | null = null
let storage: StorageService
let spellcheckService: SpellcheckService

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    title: 'MiLibro Studio',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  })

  // Right-click context menu for standard edit actions
  mainWindow.webContents.on('context-menu', (_event, params) => {
    if (!mainWindow || !params.isEditable) return
    const menu = Menu.buildFromTemplate([
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      { type: 'separator' },
      { role: 'selectAll' }
    ])
    menu.popup({ window: mainWindow })
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

async function resolveCoverPath(book: BookMetadata): Promise<string | undefined> {
  if (!book.coverAsset) return undefined
  try {
    return await storage.getAssetPath(book.id, book.coverAsset)
  } catch {
    return undefined
  }
}

async function readCoverDataUri(book: BookMetadata): Promise<string | undefined> {
  const coverPath = await resolveCoverPath(book)
  if (!coverPath) return undefined
  try {
    const buf = await fs.readFile(coverPath)
    const ext = path.extname(coverPath).toLowerCase().replace('.', '') || 'png'
    return `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${buf.toString('base64')}`
  } catch {
    return undefined
  }
}

function registerIpcHandlers(): void {
  // Config
  ipcMain.handle('config:get', () => storage.getConfig())
  ipcMain.handle('config:update', (_e, patch: Partial<AppConfig>) => storage.updateConfig(patch))

  // Books
  ipcMain.handle('books:list', () => storage.listBooks())
  ipcMain.handle('books:create', (_e, input: CreateBookInput) => storage.createBook(input))
  ipcMain.handle('books:get', (_e, bookId: string) => storage.getBook(bookId))
  ipcMain.handle('books:update', (_e, bookId: string, patch: Partial<BookMetadata>) =>
    storage.updateBookMetadata(bookId, patch)
  )
  ipcMain.handle('books:delete', (_e, bookId: string) => storage.deleteBook(bookId))
  ipcMain.handle('books:uploadCover', async (_e, bookId: string) => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
    })
    if (res.canceled || res.filePaths.length === 0) return null
    const filename = await storage.saveAssetFromFile(bookId, res.filePaths[0], 'cover')
    await storage.updateBookMetadata(bookId, { coverAsset: filename })
    return filename
  })

  // Chapters
  ipcMain.handle('chapters:list', (_e, bookId: string) => storage.listChapters(bookId))
  ipcMain.handle('chapters:create', (_e, bookId: string, input: CreateChapterInput) =>
    storage.createChapter(bookId, input)
  )
  ipcMain.handle('chapters:save', (_e, bookId: string, chapter: Chapter) =>
    storage.saveChapter(bookId, chapter)
  )
  ipcMain.handle('chapters:delete', (_e, bookId: string, chapterId: string) =>
    storage.deleteChapter(bookId, chapterId)
  )
  ipcMain.handle('chapters:reorder', (_e, bookId: string, orderedIds: string[]) =>
    storage.reorderChapters(bookId, orderedIds)
  )
  ipcMain.handle('chapters:insertImage', async (_e, bookId: string) => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }]
    })
    if (res.canceled || res.filePaths.length === 0) return null
    const filename = await storage.saveAssetFromFile(bookId, res.filePaths[0], 'img')
    return `milibro-asset://${bookId}/${filename}`
  })

  // Snapshots
  ipcMain.handle('snapshots:list', (_e, bookId: string, chapterId: string) =>
    storage.listSnapshots(bookId, chapterId)
  )
  ipcMain.handle('snapshots:create', (_e, bookId: string, chapterId: string, label: string) =>
    storage.createSnapshot(bookId, chapterId, label)
  )
  ipcMain.handle('snapshots:restore', (_e, bookId: string, chapterId: string, snapshotId: string) =>
    storage.restoreSnapshot(bookId, chapterId, snapshotId)
  )

  // Characters & Relationships
  ipcMain.handle('characters:list', (_e, bookId: string) => storage.listCharacters(bookId))
  ipcMain.handle('characters:save', (_e, bookId: string, character: Character) =>
    storage.saveCharacter(bookId, character)
  )
  ipcMain.handle('characters:delete', (_e, bookId: string, characterId: string) =>
    storage.deleteCharacter(bookId, characterId)
  )
  ipcMain.handle('characters:uploadAvatar', async (_e, bookId: string) => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
    })
    if (res.canceled || res.filePaths.length === 0) return null
    return storage.saveAssetFromFile(bookId, res.filePaths[0], 'avatar')
  })
  ipcMain.handle('characters:getGraph', (_e, bookId: string) => storage.getCharacterGraph(bookId))
  ipcMain.handle('characters:saveGraph', (_e, bookId: string, graph: CharacterGraphData) =>
    storage.saveCharacterGraph(bookId, graph)
  )

  // Planning
  ipcMain.handle('planning:listLocations', (_e, bookId: string) => storage.listLocations(bookId))
  ipcMain.handle('planning:saveLocation', (_e, bookId: string, card: LocationCard) =>
    storage.saveLocation(bookId, card)
  )
  ipcMain.handle('planning:deleteLocation', (_e, bookId: string, id: string) =>
    storage.deleteLocation(bookId, id)
  )
  ipcMain.handle('planning:listPlotCards', (_e, bookId: string) => storage.listPlotCards(bookId))
  ipcMain.handle('planning:savePlotCard', (_e, bookId: string, card: PlotCard) =>
    storage.savePlotCard(bookId, card)
  )
  ipcMain.handle('planning:deletePlotCard', (_e, bookId: string, id: string) =>
    storage.deletePlotCard(bookId, id)
  )

  // Import
  ipcMain.handle('import:fileAsBook', async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Documents', extensions: ['epub', 'pdf', 'docx', 'md', 'markdown', 'txt'] }]
    })
    if (res.canceled || res.filePaths.length === 0) return { canceled: true }

    try {
      const imported = await importDocument(res.filePaths[0])
      let book = await storage.createBook({
        title: imported.title,
        author: imported.author,
        language: imported.language
      })

      // Remove default empty Chapter 1 before adding imported chapters
      const initialChapters = await storage.listChapters(book.id)
      for (const ch of initialChapters) {
        await storage.deleteChapter(book.id, ch.id)
      }

      if (imported.coverBuffer) {
        const coverAsset = await storage.saveAssetFromBuffer(
          book.id,
          imported.coverBuffer,
          imported.coverExt || '.png',
          'cover'
        )
        book = await storage.updateBookMetadata(book.id, { coverAsset })
      }

      const createdChapters: Chapter[] = []
      for (const ch of imported.chapters) {
        const created = await storage.createChapter(book.id, {
          title: ch.title,
          section: ch.section,
          contentHtml: ch.contentHtml
        })
        createdChapters.push(created)
      }

      book = await storage.getBook(book.id)
      return { book, chapters: createdChapters }
    } catch (err) {
      return { error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('import:fileAsChapters', async (_e, bookId: string) => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Documents', extensions: ['epub', 'pdf', 'docx', 'md', 'markdown', 'txt'] }]
    })
    if (res.canceled || res.filePaths.length === 0) return { canceled: true }

    try {
      const imported = await importDocument(res.filePaths[0])
      const createdChapters: Chapter[] = []
      for (const ch of imported.chapters) {
        const created = await storage.createChapter(bookId, {
          title: ch.title,
          section: ch.section,
          contentHtml: ch.contentHtml
        })
        createdChapters.push(created)
      }
      return { chapters: createdChapters }
    } catch (err) {
      return { error: err instanceof Error ? err.message : String(err) }
    }
  })

  // Export
  ipcMain.handle('export:previewHtml', async (_e, bookId: string, options: ExportOptions) => {
    const book = await storage.getBook(bookId)
    const chapters = await storage.listChapters(bookId)
    const coverDataUri = await readCoverDataUri(book)
    return buildBookHtmlDocument(book, chapters, options, coverDataUri, false)
  })

  ipcMain.handle('export:book', async (_e, bookId: string, options: ExportOptions) => {
    const book = await storage.getBook(bookId)
    const chapters = await storage.listChapters(bookId)
    const coverPath = await resolveCoverPath(book)

    const extMap: Record<ExportOptions['format'], string> = {
      epub: 'epub',
      pdf: 'pdf',
      docx: 'docx',
      md: 'md',
      html: 'html'
    }
    const ext = extMap[options.format]
    const defaultName = `${book.slug || 'libro'}.${ext}`

    const res = await dialog.showSaveDialog({
      defaultPath: defaultName,
      filters: [{ name: ext.toUpperCase(), extensions: [ext] }]
    })
    if (res.canceled || !res.filePath) {
      return { success: false, canceled: true }
    }

    try {
      if (options.format === 'epub') {
        await exportToEpub(book, chapters, options, res.filePath, coverPath)
      } else if (options.format === 'pdf') {
        await exportToPdf(book, chapters, options, res.filePath, coverPath)
      } else if (options.format === 'docx') {
        await exportToDocx(book, chapters, options, res.filePath)
      } else if (options.format === 'md') {
        await exportToMarkdown(book, chapters, options, res.filePath)
      } else {
        await exportToHtml(book, chapters, options, res.filePath, coverPath)
      }
      return { success: true, filePath: res.filePath }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('export:showInFolder', (_e, filePath: string) => {
    shell.showItemInFolder(filePath)
  })

  // Spellcheck & AI Autocomplete
  ipcMain.handle('spellcheck:setEnabled', (_e, enabled: boolean) => {
    mainWindow?.webContents.session.setSpellCheckerEnabled(enabled)
  })

  ipcMain.handle('spellcheck:addWords', (_e, words: string[]) => {
    spellcheckService.addSessionWords(words)
  })

  ipcMain.handle('spellcheck:checkWords', (_e, words: string[], locale: Locale) => {
    return spellcheckService.checkWords(words, locale)
  })

  ipcMain.handle('spellcheck:suggest', (_e, word: string, locale: Locale) => {
    return spellcheckService.suggest(word, locale)
  })

  ipcMain.handle('spellcheck:addWord', async (_e, word: string) => {
    const clean = word.trim()
    if (!clean) return
    spellcheckService.addCustomWord(clean)
    const cfg = await storage.getConfig()
    const current = cfg.customDictionary ?? []
    if (!current.includes(clean)) {
      await storage.updateConfig({ customDictionary: [...current, clean] })
    }
  })

  ipcMain.handle(
    'ai:complete',
    async (_e, payload: { contextBefore: string; bookTitle: string; language: string }) => {
      const cfg = await storage.getConfig()
      return requestAiCompletion(cfg.aiAutocomplete, payload)
    }
  )
}

app.whenReady().then(async () => {
  const userDataDir = app.getPath('userData')
  const defaultLibrary = path.join(app.getPath('documents'), 'MiLibro Library')
  storage = new StorageService(userDataDir, defaultLibrary)
  const initialConfig = await storage.getConfig()
  spellcheckService = new SpellcheckService(initialConfig.customDictionary ?? [])

  protocol.handle('milibro-asset', async (request) => {
    try {
      const url = new URL(request.url)
      const bookId = url.hostname
      const filename = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
      const filePath = await storage.getAssetPath(bookId, filename)
      return net.fetch(pathToFileURL(filePath).toString())
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })

  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
