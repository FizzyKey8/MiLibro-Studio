import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import fs from 'fs/promises'
import os from 'os'
import path from 'path'
import JSZip from 'jszip'
import { exportToEpub } from '../src/main/services/exporters/epub'
import { exportToDocx, exportToHtml, exportToMarkdown } from '../src/main/services/exporters/other'
import { importDocument, splitPlainTextIntoChapters } from '../src/main/services/importers'
import type { BookMetadata, Chapter, ExportOptions } from '../src/shared/types'

describe('Importers and Exporters', () => {
  let tmpDir: string

  const sampleBook: BookMetadata = {
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'libro-prueba',
    title: 'Libro de Prueba',
    subtitle: 'Una historia editorial',
    author: 'Autor Test',
    language: 'es',
    isbn: '978-0-00-000000-0',
    publisher: 'MiLibro Press',
    description: 'Descripción de prueba',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    wordGoal: 10000,
    dailyWordGoal: 500,
    chapterOrder: ['ch1', 'ch2'],
    dailyStats: {}
  }

  const sampleChapters: Chapter[] = [
    {
      id: 'ch1',
      title: 'Capítulo 1: El Comienzo',
      section: 'body',
      contentHtml: '<p>Primer párrafo del libro de prueba.</p><p>Segundo párrafo con <strong>negritas</strong>.</p>',
      wordCount: 11,
      notes: '',
      updatedAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'ch2',
      title: 'Capítulo 2: El Desenlace',
      section: 'body',
      contentHtml: '<p>Final de la historia.</p>',
      wordCount: 4,
      notes: '',
      updatedAt: '2026-01-01T00:00:00.000Z'
    }
  ]

  const defaultOptions: ExportOptions = {
    format: 'epub',
    template: 'classic',
    trimSize: '6x9',
    fontSize: 11,
    includeToc: true,
    dropCaps: true,
    includeFrontMatter: true,
    includeBackMatter: true
  }

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'milibro-exp-'))
  })

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true })
  })

  it('exports a valid EPUB 3 file and round-trips through importDocument', async () => {
    const epubPath = path.join(tmpDir, 'out.epub')
    await exportToEpub(sampleBook, sampleChapters, defaultOptions, epubPath)

    const buf = await fs.readFile(epubPath)
    const zip = await JSZip.loadAsync(buf)
    expect(await zip.file('mimetype')?.async('string')).toBe('application/epub+zip')
    expect(zip.file('META-INF/container.xml')).toBeTruthy()
    expect(zip.file('OEBPS/content.opf')).toBeTruthy()
    expect(zip.file('OEBPS/nav.xhtml')).toBeTruthy()
    expect(zip.file('OEBPS/ch-001.xhtml')).toBeTruthy()

    const imported = await importDocument(epubPath)
    expect(imported.title).toBe('Libro de Prueba')
    expect(imported.author).toBe('Autor Test')
    expect(imported.chapters.length).toBeGreaterThanOrEqual(2)
    expect(imported.chapters.some((c) => c.contentHtml.includes('Primer párrafo'))).toBe(true)
  })

  it('exports DOCX, Markdown, and HTML and imports DOCX/MD/TXT', async () => {
    const docxPath = path.join(tmpDir, 'out.docx')
    const mdPath = path.join(tmpDir, 'out.md')
    const htmlPath = path.join(tmpDir, 'out.html')
    const txtPath = path.join(tmpDir, 'sample.txt')

    await exportToDocx(sampleBook, sampleChapters, defaultOptions, docxPath)
    await exportToMarkdown(sampleBook, sampleChapters, defaultOptions, mdPath)
    await exportToHtml(sampleBook, sampleChapters, defaultOptions, htmlPath)
    await fs.writeFile(txtPath, 'Capítulo 1\n\nTexto del capítulo uno.\n\nCapítulo 2\n\nTexto del capítulo dos.', 'utf-8')

    const importedDocx = await importDocument(docxPath)
    expect(importedDocx.chapters.length).toBeGreaterThanOrEqual(1)

    const importedMd = await importDocument(mdPath)
    expect(importedMd.chapters.length).toBeGreaterThanOrEqual(2)

    const importedTxt = await importDocument(txtPath)
    expect(importedTxt.chapters).toHaveLength(2)
    expect(importedTxt.chapters[0].title).toBe('Capítulo 1')
  })

  it('splits plain text (PDF/TXT) into chapters by heading regex', () => {
    const chapters = splitPlainTextIntoChapters(
      'Capítulo 1\n\nErase una vez.\n\nCapítulo 2\n\nY colorín colorado.',
      'Fallback'
    )
    expect(chapters).toHaveLength(2)
    expect(chapters[0].title).toBe('Capítulo 1')
    expect(chapters[1].title).toBe('Capítulo 2')
  })
})
