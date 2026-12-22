import fs from 'fs/promises'
import path from 'path'
import JSZip from 'jszip'
import type { BookMetadata, Chapter, ExportOptions } from '@shared/types'
import { escapeHtml, filterChaptersForExport, getEditorialCss } from '../templates'

function toValidXhtmlBody(html: string): string {
  return (html || '<p></p>')
    .replace(/<br\s*>/gi, '<br/>')
    .replace(/<hr\s*>/gi, '<hr/>')
    .replace(/<img([^>]*?)(?<!\/)>/gi, '<img$1/>')
    .replace(/&nbsp;/gi, '&#160;')
}

function getMimeType(ext: string): string {
  const lower = ext.toLowerCase()
  if (lower === '.jpg' || lower === '.jpeg') return 'image/jpeg'
  if (lower === '.webp') return 'image/webp'
  if (lower === '.svg') return 'image/svg+xml'
  return 'image/png'
}

export async function exportToEpub(
  book: BookMetadata,
  allChapters: Chapter[],
  options: ExportOptions,
  outputPath: string,
  coverPath?: string
): Promise<void> {
  const chapters = filterChaptersForExport(allChapters, options)
  const zip = new JSZip()

  // EPUB 3 spec requires 'mimetype' to be first and uncompressed (STORE)
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  )

  const css = getEditorialCss(options.template, options, false)
  zip.file('OEBPS/styles/book.css', css)

  const lang = escapeHtml(book.language || 'es')
  const manifestItems: string[] = [
    `<item id="css" href="styles/book.css" media-type="text/css"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
    `<item id="titlepage" href="titlepage.xhtml" media-type="application/xhtml+xml"/>`
  ]
  const spineItems: string[] = []
  let coverMeta = ''

  if (coverPath) {
    try {
      const coverBuf = await fs.readFile(coverPath)
      const ext = path.extname(coverPath) || '.png'
      const coverHref = `images/cover${ext}`
      zip.file(`OEBPS/${coverHref}`, coverBuf)
      manifestItems.push(
        `<item id="cover-image" href="${coverHref}" media-type="${getMimeType(ext)}" properties="cover-image"/>`,
        `<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`
      )
      zip.file(
        'OEBPS/cover.xhtml',
        `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeHtml(book.title)}</title>
  <link rel="stylesheet" type="text/css" href="styles/book.css"/>
</head>
<body>
  <div class="cover-page"><img src="${coverHref}" alt="${escapeHtml(book.title)}"/></div>
</body>
</html>`
      )
      spineItems.push(`<itemref idref="cover"/>`)
      coverMeta = `<meta name="cover" content="cover-image"/>`
    } catch {
      // Ignore missing cover file
    }
  }

  zip.file(
    'OEBPS/titlepage.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeHtml(book.title)}</title>
  <link rel="stylesheet" type="text/css" href="styles/book.css"/>
</head>
<body>
  <div class="title-page">
    <h1 class="book-title">${escapeHtml(book.title)}</h1>
    ${book.subtitle ? `<p class="book-subtitle">${escapeHtml(book.subtitle)}</p>` : ''}
    ${book.author ? `<p class="book-author">${escapeHtml(book.author)}</p>` : ''}
    ${book.publisher ? `<p class="book-publisher">${escapeHtml(book.publisher)}</p>` : ''}
  </div>
</body>
</html>`
  )
  spineItems.push(`<itemref idref="titlepage"/>`)

  const navLinks: string[] = []
  const ncxPoints: string[] = []

  chapters.forEach((ch, idx) => {
    const num = String(idx + 1).padStart(3, '0')
    const filename = `ch-${num}.xhtml`
    const itemId = `ch-${num}`

    manifestItems.push(`<item id="${itemId}" href="${filename}" media-type="application/xhtml+xml"/>`)
    spineItems.push(`<itemref idref="${itemId}"/>`)
    navLinks.push(`<li><a href="${filename}">${escapeHtml(ch.title)}</a></li>`)
    ncxPoints.push(
      `<navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}"><navLabel><text>${escapeHtml(ch.title)}</text></navLabel><content src="${filename}"/></navPoint>`
    )

    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeHtml(ch.title)}</title>
  <link rel="stylesheet" type="text/css" href="styles/book.css"/>
</head>
<body>
  <section>
    <h1 class="chapter-title">${escapeHtml(ch.title)}</h1>
    ${options.template === 'novel' ? '<div class="chapter-ornament">❧</div>' : ''}
    <div class="chapter-body">
      ${toValidXhtmlBody(ch.contentHtml)}
    </div>
  </section>
</body>
</html>`
    zip.file(`OEBPS/${filename}`, xhtml)
  })

  const tocTitle = book.language === 'en' ? 'Table of Contents' : 'Índice'
  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <title>${tocTitle}</title>
  <link rel="stylesheet" type="text/css" href="styles/book.css"/>
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>${tocTitle}</h1>
    <ol>${navLinks.join('\n')}</ol>
  </nav>
</body>
</html>`
  )

  zip.file(
    'OEBPS/toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:${escapeHtml(book.id)}"/>
    <meta name="dtb:depth" content="1"/>
  </head>
  <docTitle><text>${escapeHtml(book.title)}</text></docTitle>
  <navMap>${ncxPoints.join('\n')}</navMap>
</ncx>`
  )

  const modifiedIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId" xml:lang="${lang}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">urn:uuid:${escapeHtml(book.id)}</dc:identifier>
    <dc:title>${escapeHtml(book.title)}</dc:title>
    <dc:creator>${escapeHtml(book.author || 'MiLibro Studio')}</dc:creator>
    <dc:language>${lang}</dc:language>
    ${book.publisher ? `<dc:publisher>${escapeHtml(book.publisher)}</dc:publisher>` : ''}
    ${book.description ? `<dc:description>${escapeHtml(book.description)}</dc:description>` : ''}
    <meta property="dcterms:modified">${modifiedIso}</meta>
    ${coverMeta}
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spineItems.join('\n    ')}
  </spine>
</package>`
  )

  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
  await fs.writeFile(outputPath, buffer)
}
