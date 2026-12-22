import fs from 'fs/promises'
import path from 'path'
import JSZip from 'jszip'
import { XMLParser } from 'fast-xml-parser'
import mammoth from 'mammoth'
import { marked } from 'marked'
import { PDFParse } from 'pdf-parse'
import type { ChapterSection } from '@shared/types'

export interface ImportedChapterData {
  title: string
  section: ChapterSection
  contentHtml: string
}

export interface ImportedBookData {
  title: string
  author: string
  language: string
  coverBuffer?: Buffer
  coverExt?: string
  chapters: ImportedChapterData[]
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function stripScriptsAndStyles(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .trim()
}

function extractBodyHtml(xhtml: string): { title: string; bodyHtml: string } {
  const titleMatch = xhtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const h1Match = xhtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
  const h2Match = xhtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)
  const rawTitle = (h1Match?.[1] || h2Match?.[1] || titleMatch?.[1] || '').replace(/<[^>]+>/g, '').trim()

  const bodyMatch = xhtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i)
  let bodyHtml = stripScriptsAndStyles(bodyMatch ? bodyMatch[1] : xhtml)
  if (h1Match) {
    bodyHtml = bodyHtml.replace(h1Match[0], '').trim()
  }
  return {
    title: rawTitle,
    bodyHtml: bodyHtml || '<p></p>'
  }
}

export function splitPlainTextIntoChapters(rawText: string, fallbackTitle: string): ImportedChapterData[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const lines = normalized.split('\n')
  const chapterHeadingRegex = /^(Cap[ií]tulo|Chapter|Parte|Part|Pr[oó]logo|Prologue|Ep[ií]logo|Epilogue)\b.*$/i

  const sections: Array<{ title: string; lines: string[] }> = []
  let current: { title: string; lines: string[] } = { title: fallbackTitle, lines: [] }

  for (const line of lines) {
    const trimmed = line.trim()
    if (chapterHeadingRegex.test(trimmed) && trimmed.length <= 100) {
      if (current.lines.some((l) => l.trim().length > 0)) {
        sections.push(current)
      }
      current = { title: trimmed, lines: [] }
    } else {
      current.lines.push(line)
    }
  }
  if (current.lines.some((l) => l.trim().length > 0) || sections.length === 0) {
    sections.push(current)
  }

  return sections.map((sec, idx) => {
    const textBlock = sec.lines.join('\n').trim()
    const paragraphs = textBlock
      .split(/\n\s*\n+/)
      .map((p) => p.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join('\n')

    return {
      title: sec.title || `Capítulo ${idx + 1}`,
      section: 'body',
      contentHtml: paragraphs || '<p></p>'
    }
  })
}

function splitHtmlByH1(html: string, fallbackTitle: string): ImportedChapterData[] {
  const cleaned = stripScriptsAndStyles(html)
  const parts = cleaned.split(/(?=<h1\b[^>]*>)/i).filter((p) => p.trim().length > 0)
  if (parts.length <= 1) {
    const h1Match = cleaned.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
    const title = h1Match ? h1Match[1].replace(/<[^>]+>/g, '').trim() : fallbackTitle
    const body = h1Match ? cleaned.replace(h1Match[0], '').trim() : cleaned
    return [{ title: title || fallbackTitle, section: 'body', contentHtml: body || '<p></p>' }]
  }

  return parts.map((part, idx) => {
    const h1Match = part.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
    const title = h1Match ? h1Match[1].replace(/<[^>]+>/g, '').trim() : `${fallbackTitle} ${idx + 1}`
    const body = h1Match ? part.replace(h1Match[0], '').trim() : part.trim()
    return {
      title: title || `Capítulo ${idx + 1}`,
      section: 'body',
      contentHtml: body || '<p></p>'
    }
  })
}

async function importEpub(filePath: string, baseName: string): Promise<ImportedBookData> {
  const buf = await fs.readFile(filePath)
  const zip = await JSZip.loadAsync(buf)
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_'
  })

  const containerXml = await zip.file('META-INF/container.xml')?.async('string')
  if (!containerXml) throw new Error('Invalid EPUB: missing META-INF/container.xml')

  const containerObj = parser.parse(containerXml)
  const rootfile = containerObj?.container?.rootfiles?.rootfile
  const opfPath: string = Array.isArray(rootfile) ? rootfile[0]['@_full-path'] : rootfile?.['@_full-path']
  if (!opfPath) throw new Error('Invalid EPUB: missing OPF path')

  const opfXml = await zip.file(opfPath)?.async('string')
  if (!opfXml) throw new Error(`Invalid EPUB: missing ${opfPath}`)

  const opfDir = path.posix.dirname(opfPath)
  const resolveOpfHref = (href: string): string => {
    const decoded = decodeURIComponent(href.split('#')[0])
    return opfDir === '.' ? decoded : path.posix.normalize(path.posix.join(opfDir, decoded))
  }

  const opf = parser.parse(opfXml)
  const pkg = opf?.package
  const metadata = pkg?.metadata ?? {}

  const extractMetaText = (val: unknown): string => {
    if (!val) return ''
    if (typeof val === 'string') return val.trim()
    if (Array.isArray(val)) return extractMetaText(val[0])
    if (typeof val === 'object' && val !== null && '#text' in val) {
      return String((val as Record<string, unknown>)['#text'] ?? '').trim()
    }
    return ''
  }

  const title = extractMetaText(metadata['dc:title']) || baseName
  const author = extractMetaText(metadata['dc:creator'])
  const language = extractMetaText(metadata['dc:language']) || 'es'

  const manifestRaw = pkg?.manifest?.item
  const manifestItems: Array<Record<string, string>> = Array.isArray(manifestRaw)
    ? manifestRaw
    : manifestRaw
      ? [manifestRaw]
      : []

  const manifestById = new Map<string, Record<string, string>>()
  for (const item of manifestItems) {
    if (item['@_id']) manifestById.set(item['@_id'], item)
  }

  // Cover lookup
  let coverBuffer: Buffer | undefined
  let coverExt: string | undefined
  let coverItem = manifestItems.find((i) => String(i['@_properties'] || '').includes('cover-image'))
  if (!coverItem && metadata.meta) {
    const metas = Array.isArray(metadata.meta) ? metadata.meta : [metadata.meta]
    const coverMeta = metas.find((m: Record<string, string>) => m?.['@_name'] === 'cover')
    if (coverMeta?.['@_content']) {
      coverItem = manifestById.get(coverMeta['@_content'])
    }
  }
  if (coverItem?.['@_href']) {
    const coverZipPath = resolveOpfHref(coverItem['@_href'])
    const file = zip.file(coverZipPath)
    if (file) {
      coverBuffer = await file.async('nodebuffer')
      coverExt = path.extname(coverZipPath) || '.png'
    }
  }

  const spineRaw = pkg?.spine?.itemref
  const spineItems: Array<Record<string, string>> = Array.isArray(spineRaw)
    ? spineRaw
    : spineRaw
      ? [spineRaw]
      : []

  const chapters: ImportedChapterData[] = []
  for (let i = 0; i < spineItems.length; i++) {
    const idref = spineItems[i]['@_idref']
    const item = manifestById.get(idref)
    if (!item?.['@_href']) continue
    const mediaType = item['@_media-type'] || ''
    if (!mediaType.includes('html') && !mediaType.includes('xml')) continue

    const href = resolveOpfHref(item['@_href'])
    // Skip navigation or cover wrapper files
    if (String(item['@_properties'] || '').includes('nav') || href.toLowerCase().includes('cover.xhtml')) {
      continue
    }

    const content = await zip.file(href)?.async('string')
    if (!content) continue

    const { title: chTitle, bodyHtml } = extractBodyHtml(content)
    const plainCheck = bodyHtml.replace(/<[^>]+>/g, '').trim()
    if (!plainCheck) continue

    chapters.push({
      title: chTitle || `Capítulo ${chapters.length + 1}`,
      section: 'body',
      contentHtml: bodyHtml
    })
  }

  if (chapters.length === 0) {
    chapters.push({ title: 'Capítulo 1', section: 'body', contentHtml: '<p></p>' })
  }

  return { title, author, language, coverBuffer, coverExt, chapters }
}

async function importPdf(filePath: string, baseName: string): Promise<ImportedBookData> {
  const buf = await fs.readFile(filePath)
  const parser = new PDFParse({ data: buf })
  try {
    const result = await parser.getText()
    const chapters = splitPlainTextIntoChapters(result.text || '', baseName)
    return {
      title: baseName,
      author: '',
      language: 'es',
      chapters
    }
  } finally {
    await parser.destroy().catch(() => {})
  }
}

async function importDocx(filePath: string, baseName: string): Promise<ImportedBookData> {
  const result = await mammoth.convertToHtml({ path: filePath })
  const chapters = splitHtmlByH1(result.value, baseName)
  return {
    title: baseName,
    author: '',
    language: 'es',
    chapters
  }
}

async function importMarkdown(filePath: string, baseName: string): Promise<ImportedBookData> {
  const raw = await fs.readFile(filePath, 'utf-8')
  const html = await marked.parse(raw)
  const chapters = splitHtmlByH1(html, baseName)
  return {
    title: baseName,
    author: '',
    language: 'es',
    chapters
  }
}

async function importTxt(filePath: string, baseName: string): Promise<ImportedBookData> {
  const raw = await fs.readFile(filePath, 'utf-8')
  const chapters = splitPlainTextIntoChapters(raw, baseName)
  return {
    title: baseName,
    author: '',
    language: 'es',
    chapters
  }
}

export async function importDocument(filePath: string): Promise<ImportedBookData> {
  const ext = path.extname(filePath).toLowerCase()
  const baseName = path.basename(filePath, ext)

  if (ext === '.epub') return importEpub(filePath, baseName)
  if (ext === '.pdf') return importPdf(filePath, baseName)
  if (ext === '.docx') return importDocx(filePath, baseName)
  if (ext === '.md' || ext === '.markdown') return importMarkdown(filePath, baseName)
  if (ext === '.txt') return importTxt(filePath, baseName)

  throw new Error(`Unsupported file format: ${ext}`)
}
