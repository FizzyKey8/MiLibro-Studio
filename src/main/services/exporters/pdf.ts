import fs from 'fs/promises'
import os from 'os'
import path from 'path'
import { BrowserWindow } from 'electron'
import type { BookMetadata, Chapter, ExportOptions } from '@shared/types'
import { buildBookHtmlDocument } from '../templates'

async function readCoverAsDataUri(coverPath?: string): Promise<string | undefined> {
  if (!coverPath) return undefined
  try {
    const buf = await fs.readFile(coverPath)
    const ext = path.extname(coverPath).toLowerCase().replace('.', '') || 'png'
    const mime = ext === 'jpg' ? 'jpeg' : ext
    return `data:image/${mime};base64,${buf.toString('base64')}`
  } catch {
    return undefined
  }
}

export async function exportToPdf(
  book: BookMetadata,
  chapters: Chapter[],
  options: ExportOptions,
  outputPath: string,
  coverPath?: string
): Promise<void> {
  const coverDataUri = await readCoverAsDataUri(coverPath)
  const html = buildBookHtmlDocument(book, chapters, options, coverDataUri, true)

  const tmpHtmlPath = path.join(os.tmpdir(), `milibro-pdf-${Date.now()}.html`)
  await fs.writeFile(tmpHtmlPath, html, 'utf-8')

  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true
    }
  })

  try {
    await win.loadFile(tmpHtmlPath)
    const pdfBuffer = await win.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 }
    })
    await fs.writeFile(outputPath, pdfBuffer)
  } finally {
    win.destroy()
    await fs.rm(tmpHtmlPath, { force: true }).catch(() => {})
  }
}
