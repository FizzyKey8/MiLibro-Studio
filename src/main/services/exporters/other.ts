import fs from 'fs/promises'
import path from 'path'
import { AlignmentType, Document, HeadingLevel, Packer, PageBreak, Paragraph, TextRun } from 'docx'
import type { BookMetadata, Chapter, ExportOptions } from '@shared/types'
import { buildBookHtmlDocument, filterChaptersForExport } from '../templates'

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
}

function htmlToPlainBlocks(html: string): Array<{ tag: string; text: string }> {
  const blocks: Array<{ tag: string; text: string }> = []
  const regex = /<(h1|h2|h3|p|blockquote|li|hr)[^>]*>([\s\S]*?)<\/\1>|<hr\s*\/?>/gi
  let match: RegExpExecArray | null
  while ((match = regex.exec(html)) !== null) {
    if (!match[1]) {
      blocks.push({ tag: 'hr', text: '* * *' })
    } else {
      const tag = match[1].toLowerCase()
      const text = stripTags(match[2]).trim()
      if (text || tag === 'hr') {
        blocks.push({ tag, text })
      }
    }
  }
  if (blocks.length === 0) {
    const plain = stripTags(html).trim()
    if (plain) blocks.push({ tag: 'p', text: plain })
  }
  return blocks
}

export async function exportToDocx(
  book: BookMetadata,
  allChapters: Chapter[],
  options: ExportOptions,
  outputPath: string
): Promise<void> {
  const chapters = filterChaptersForExport(allChapters, options)
  const children: Paragraph[] = [
    new Paragraph({
      text: book.title,
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 }
    })
  ]

  if (book.subtitle) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: book.subtitle, italics: true, size: 28 })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 }
      })
    )
  }
  if (book.author) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: book.author, size: 24 })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 }
      })
    )
  }

  for (const ch of chapters) {
    children.push(new Paragraph({ children: [new PageBreak()] }))
    children.push(
      new Paragraph({
        text: ch.title,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 240 }
      })
    )

    const blocks = htmlToPlainBlocks(ch.contentHtml)
    for (const block of blocks) {
      if (block.tag === 'h1') {
        children.push(new Paragraph({ text: block.text, heading: HeadingLevel.HEADING_1, spacing: { after: 160 } }))
      } else if (block.tag === 'h2') {
        children.push(new Paragraph({ text: block.text, heading: HeadingLevel.HEADING_2, spacing: { after: 140 } }))
      } else if (block.tag === 'h3') {
        children.push(new Paragraph({ text: block.text, heading: HeadingLevel.HEADING_3, spacing: { after: 120 } }))
      } else if (block.tag === 'hr') {
        children.push(
          new Paragraph({
            text: '*   *   *',
            alignment: AlignmentType.CENTER,
            spacing: { before: 200, after: 200 }
          })
        )
      } else if (block.tag === 'blockquote') {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: block.text, italics: true })],
            indent: { left: 720 },
            spacing: { after: 140 }
          })
        )
      } else {
        children.push(
          new Paragraph({
            text: block.text,
            spacing: { after: 140 }
          })
        )
      }
    }
  }

  const doc = new Document({
    creator: book.author || 'MiLibro Studio',
    title: book.title,
    sections: [{ children }]
  })
  const buffer = await Packer.toBuffer(doc)
  await fs.writeFile(outputPath, buffer)
}

export async function exportToMarkdown(
  book: BookMetadata,
  allChapters: Chapter[],
  options: ExportOptions,
  outputPath: string
): Promise<void> {
  const chapters = filterChaptersForExport(allChapters, options)
  const parts: string[] = [`# ${book.title}`]
  if (book.subtitle) parts.push(`*${book.subtitle}*`)
  if (book.author) parts.push(`**${book.author}**`)
  parts.push('---')

  for (const ch of chapters) {
    parts.push(`\n# ${ch.title}\n`)
    const blocks = htmlToPlainBlocks(ch.contentHtml)
    for (const block of blocks) {
      if (block.tag === 'h1') parts.push(`## ${block.text}`)
      else if (block.tag === 'h2') parts.push(`### ${block.text}`)
      else if (block.tag === 'h3') parts.push(`#### ${block.text}`)
      else if (block.tag === 'blockquote') parts.push(`> ${block.text}`)
      else if (block.tag === 'li') parts.push(`- ${block.text}`)
      else if (block.tag === 'hr') parts.push(`\n* * *\n`)
      else parts.push(block.text)
    }
  }

  await fs.writeFile(outputPath, parts.join('\n\n'), 'utf-8')
}

export async function exportToHtml(
  book: BookMetadata,
  allChapters: Chapter[],
  options: ExportOptions,
  outputPath: string,
  coverPath?: string
): Promise<void> {
  let coverDataUri: string | undefined
  if (coverPath) {
    try {
      const buf = await fs.readFile(coverPath)
      const ext = path.extname(coverPath).toLowerCase().replace('.', '') || 'png'
      coverDataUri = `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${buf.toString('base64')}`
    } catch {
      coverDataUri = undefined
    }
  }
  const html = buildBookHtmlDocument(book, allChapters, options, coverDataUri, false)
  await fs.writeFile(outputPath, html, 'utf-8')
}
