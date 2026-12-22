import type { BookMetadata, Chapter, EditorialTemplate, ExportOptions, TrimSize } from '@shared/types'

const TRIM_DIMENSIONS: Record<TrimSize, { width: string; height: string }> = {
  '5x8': { width: '5in', height: '8in' },
  '5.5x8.5': { width: '5.5in', height: '8.5in' },
  '6x9': { width: '6in', height: '9in' },
  a5: { width: '148mm', height: '210mm' },
  a4: { width: '210mm', height: '297mm' }
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function getEditorialCss(template: EditorialTemplate, options: ExportOptions, isPdf = false): string {
  const trim = TRIM_DIMENSIONS[options.trimSize] ?? TRIM_DIMENSIONS['6x9']
  const fontSize = options.fontSize || 11

  const fontFamily =
    template === 'modern'
      ? '"Inter", "Helvetica Neue", Arial, sans-serif'
      : '"Georgia", "Palatino Linotype", "Book Antiqua", serif'

  const headingFont =
    template === 'modern'
      ? '"Inter", "Helvetica Neue", Arial, sans-serif'
      : '"Georgia", "Palatino Linotype", serif'

  const pageCss = isPdf
    ? `
    @page {
      size: ${trim.width} ${trim.height};
      margin: 0.8in 0.75in 0.85in 0.75in;
      @bottom-center {
        content: counter(page);
        font-family: ${fontFamily};
        font-size: 9pt;
        color: #666;
      }
    }
    @page :first {
      @bottom-center { content: normal; }
    }
    @page cover {
      margin: 0;
      @bottom-center { content: normal; }
    }
    @page front {
      @bottom-center { content: normal; }
    }
  `
    : ''

  const dropCapsCss = options.dropCaps
    ? `
    .chapter-body > p:first-of-type::first-letter {
      float: left;
      font-size: 3.3em;
      line-height: 0.84;
      padding-right: 0.08em;
      padding-top: 0.04em;
      font-weight: bold;
    }
  `
    : ''

  const templateSpecific =
    template === 'classic'
      ? `
    h1.chapter-title {
      text-align: center;
      font-size: 1.9em;
      font-weight: 700;
      margin: 2em 0 1.4em;
      letter-spacing: 0.02em;
    }
    .chapter-body p {
      text-indent: 1.4em;
      margin: 0 0 0.35em;
      text-align: justify;
    }
    .chapter-body > p:first-of-type,
    .chapter-body hr + p,
    .chapter-body h2 + p,
    .chapter-body h3 + p {
      text-indent: 0;
    }
  `
      : template === 'modern'
        ? `
    h1.chapter-title {
      text-align: left;
      font-size: 2em;
      font-weight: 700;
      margin: 1.5em 0 1em;
      padding-bottom: 0.4em;
      border-bottom: 2px solid #222;
    }
    .chapter-body p {
      text-indent: 0;
      margin: 0 0 0.9em;
      text-align: left;
    }
  `
        : `
    h1.chapter-title {
      text-align: center;
      font-size: 1.85em;
      font-style: italic;
      font-weight: 400;
      margin: 2em 0 0.4em;
    }
    .chapter-ornament {
      text-align: center;
      color: #666;
      margin-bottom: 1.6em;
      font-size: 1.2em;
    }
    .chapter-body p {
      text-indent: 1.3em;
      margin: 0 0 0.35em;
      text-align: justify;
    }
    .chapter-body > p:first-of-type {
      text-indent: 0;
    }
  `

  return `
    ${pageCss}
    body {
      font-family: ${fontFamily};
      font-size: ${fontSize}pt;
      line-height: 1.6;
      color: #1a1a1a;
      margin: 0;
      padding: 0;
    }
    h1, h2, h3 {
      font-family: ${headingFont};
      page-break-after: avoid;
      break-after: avoid;
    }
    .cover-page {
      page: cover;
      page-break-after: always;
      break-after: page;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 95vh;
      text-align: center;
    }
    .cover-page img {
      max-width: 100%;
      max-height: 95vh;
      object-fit: contain;
    }
    .title-page {
      page: front;
      page-break-after: always;
      break-after: page;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      min-height: 75vh;
      padding: 2em 1em;
    }
    .title-page .book-title {
      font-size: 2.4em;
      font-weight: 700;
      margin: 0 0 0.35em;
    }
    .title-page .book-subtitle {
      font-size: 1.2em;
      font-style: italic;
      color: #444;
      margin: 0 0 1.8em;
    }
    .title-page .book-author {
      font-size: 1.15em;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-top: 1.5em;
    }
    .title-page .book-publisher {
      font-size: 0.9em;
      color: #666;
      margin-top: 3em;
    }
    .toc-page {
      page: front;
      page-break-after: always;
      break-after: page;
      padding-top: 1.5em;
    }
    .toc-page h2 {
      text-align: center;
      margin-bottom: 1.2em;
    }
    .toc-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .toc-list li {
      padding: 0.35em 0;
      border-bottom: 1px dotted #ccc;
    }
    .toc-list a {
      color: inherit;
      text-decoration: none;
    }
    .chapter-section {
      page-break-before: always;
      break-before: page;
    }
    .chapter-body blockquote {
      margin: 1em 1.5em;
      padding-left: 1em;
      border-left: 2px solid #888;
      font-style: italic;
      color: #333;
    }
    .chapter-body hr {
      border: none;
      text-align: center;
      margin: 1.5em 0;
    }
    .chapter-body hr::after {
      content: "*   *   *";
      letter-spacing: 0.3em;
      color: #666;
    }
    .chapter-body img {
      max-width: 100%;
      height: auto;
      display: block;
      margin: 1em auto;
    }
    ${templateSpecific}
    ${dropCapsCss}
  `
}

export function filterChaptersForExport(chapters: Chapter[], options: ExportOptions): Chapter[] {
  return chapters.filter((ch) => {
    if (ch.section === 'front' && !options.includeFrontMatter) return false
    if (ch.section === 'back' && !options.includeBackMatter) return false
    return true
  })
}

export function buildBookHtmlDocument(
  book: BookMetadata,
  allChapters: Chapter[],
  options: ExportOptions,
  coverDataUri?: string,
  isPdf = false
): string {
  const chapters = filterChaptersForExport(allChapters, options)
  const css = getEditorialCss(options.template, options, isPdf)
  const tocLabel = book.language === 'en' ? 'Table of Contents' : 'Índice'

  const coverHtml = coverDataUri
    ? `<div class="cover-page"><img src="${coverDataUri}" alt="${escapeHtml(book.title)}" /></div>`
    : ''

  const titlePageHtml = `
    <div class="title-page">
      <div class="book-title">${escapeHtml(book.title)}</div>
      ${book.subtitle ? `<div class="book-subtitle">${escapeHtml(book.subtitle)}</div>` : ''}
      ${book.author ? `<div class="book-author">${escapeHtml(book.author)}</div>` : ''}
      ${book.publisher ? `<div class="book-publisher">${escapeHtml(book.publisher)}</div>` : ''}
    </div>
  `

  const tocHtml = options.includeToc
    ? `
    <div class="toc-page">
      <h2>${tocLabel}</h2>
      <ul class="toc-list">
        ${chapters
          .map((ch, idx) => `<li><a href="#ch-${idx}">${escapeHtml(ch.title)}</a></li>`)
          .join('\n')}
      </ul>
    </div>
  `
    : ''

  const chaptersHtml = chapters
    .map(
      (ch, idx) => `
      <section class="chapter-section" id="ch-${idx}">
        <h1 class="chapter-title">${escapeHtml(ch.title)}</h1>
        ${options.template === 'novel' ? '<div class="chapter-ornament">❧</div>' : ''}
        <div class="chapter-body">${ch.contentHtml || '<p></p>'}</div>
      </section>
    `
    )
    .join('\n')

  return `<!DOCTYPE html>
<html lang="${escapeHtml(book.language || 'es')}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(book.title)}</title>
  <style>${css}</style>
</head>
<body>
  ${coverHtml}
  ${titlePageHtml}
  ${tocHtml}
  ${chaptersHtml}
</body>
</html>`
}
