import React, { useEffect, useState } from 'react'
import { CheckCircle2, Download, FolderOpen, ImagePlus, Trash2 } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import type { EditorialTemplate, ExportFormat, ExportOptions, TrimSize } from '@shared/types'

export const ExportView: React.FC = () => {
  const { config, activeBook, updateActiveBook, uploadCover } = useAppStore()
  const t = getTranslations(config.locale)

  const [options, setOptions] = useState<ExportOptions>({
    format: 'epub',
    template: 'classic',
    trimSize: '6x9',
    fontSize: 11,
    includeToc: true,
    dropCaps: true,
    includeFrontMatter: true,
    includeBackMatter: true
  })

  const [previewHtml, setPreviewHtml] = useState('')
  const [exporting, setExporting] = useState(false)
  const [resultPath, setResultPath] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!activeBook) return
    let cancelled = false
    window.milibro.export.previewHtml(activeBook.id, options).then((html) => {
      if (!cancelled) setPreviewHtml(html)
    })
    return () => {
      cancelled = true
    }
  }, [activeBook, options])

  if (!activeBook) return null

  const handleExport = async () => {
    setExporting(true)
    setErrorMsg(null)
    setResultPath(null)
    try {
      const res = await window.milibro.export.book(activeBook.id, options)
      if (res.error) setErrorMsg(res.error)
      else if (res.success && res.filePath) setResultPath(res.filePath)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Left Settings & Metadata */}
      <div className="w-[430px] shrink-0 border-r overflow-y-auto p-6 space-y-6" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
        <h2 className="text-lg font-bold">{t.export.title}</h2>

        {/* Cover + Book Metadata */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            {t.export.metadataTitle}
          </h3>

          <div className="flex items-center gap-4">
            <div
              className="w-20 h-28 rounded-lg border overflow-hidden flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
            >
              {activeBook.coverAsset ? (
                <img
                  src={`milibro-asset://${activeBook.id}/${activeBook.coverAsset}`}
                  alt={activeBook.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[10px] text-center px-1" style={{ color: 'var(--text-muted)' }}>
                  Cover
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={uploadCover}
                className="px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{t.export.uploadCover}</span>
              </button>

              {activeBook.coverAsset && (
                <button
                  type="button"
                  onClick={() => updateActiveBook({ coverAsset: undefined })}
                  className="px-3 py-1.5 rounded-lg border text-xs text-red-500 flex items-center gap-1.5 cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.export.removeCover}</span>
                </button>
              )}
            </div>
          </div>

          <input
            type="text"
            value={activeBook.title}
            onChange={(e) => updateActiveBook({ title: e.target.value })}
            placeholder={t.dashboard.bookTitle}
            className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
            style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
          />
          <input
            type="text"
            value={activeBook.subtitle}
            onChange={(e) => updateActiveBook({ subtitle: e.target.value })}
            placeholder={t.export.subtitle}
            className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
            style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={activeBook.author}
              onChange={(e) => updateActiveBook({ author: e.target.value })}
              placeholder={t.export.author}
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
            />
            <input
              type="text"
              value={activeBook.isbn}
              onChange={(e) => updateActiveBook({ isbn: e.target.value })}
              placeholder={t.export.isbn}
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
            />
          </div>
          <input
            type="text"
            value={activeBook.publisher}
            onChange={(e) => updateActiveBook({ publisher: e.target.value })}
            placeholder={t.export.publisher}
            className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
            style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
          />
        </section>

        {/* Export & Layout Settings */}
        <section className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            {t.export.settingsTitle}
          </h3>

          <div>
            <label className="block text-xs font-medium mb-1">{t.export.format}</label>
            <select
              value={options.format}
              onChange={(e) => setOptions({ ...options, format: e.target.value as ExportFormat })}
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none cursor-pointer"
              style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
            >
              <option value="epub">EPUB 3 (Kindle / Kobo / Apple Books)</option>
              <option value="pdf">PDF (Imprenta / Print-ready)</option>
              <option value="docx">DOCX (Microsoft Word)</option>
              <option value="md">Markdown (.md)</option>
              <option value="html">HTML5 (.html)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">{t.export.template}</label>
            <select
              value={options.template}
              onChange={(e) => setOptions({ ...options, template: e.target.value as EditorialTemplate })}
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none cursor-pointer"
              style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
            >
              <option value="classic">{t.export.templates.classic}</option>
              <option value="modern">{t.export.templates.modern}</option>
              <option value="novel">{t.export.templates.novel}</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">{t.export.trimSize}</label>
              <select
                value={options.trimSize}
                onChange={(e) => setOptions({ ...options, trimSize: e.target.value as TrimSize })}
                className="w-full px-2.5 py-2 rounded-lg border text-xs outline-none cursor-pointer"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              >
                <option value="5x8">5 × 8 in</option>
                <option value="5.5x8.5">5.5 × 8.5 in</option>
                <option value="6x9">6 × 9 in</option>
                <option value="a5">A5 (148 × 210 mm)</option>
                <option value="a4">A4 (210 × 297 mm)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">{t.export.fontSize}</label>
              <input
                type="number"
                min={9}
                max={16}
                value={options.fontSize}
                onChange={(e) => setOptions({ ...options, fontSize: Number(e.target.value) || 11 })}
                className="w-full px-2.5 py-2 rounded-lg border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              />
            </div>
          </div>

          <div className="space-y-2 pt-1 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.includeToc}
                onChange={(e) => setOptions({ ...options, includeToc: e.target.checked })}
              />
              <span>{t.export.includeToc}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.dropCaps}
                onChange={(e) => setOptions({ ...options, dropCaps: e.target.checked })}
              />
              <span>{t.export.dropCaps}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.includeFrontMatter}
                onChange={(e) => setOptions({ ...options, includeFrontMatter: e.target.checked })}
              />
              <span>{t.export.includeFrontMatter}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.includeBackMatter}
                onChange={(e) => setOptions({ ...options, includeBackMatter: e.target.checked })}
              />
              <span>{t.export.includeBackMatter}</span>
            </label>
          </div>
        </section>

        <button
          onClick={handleExport}
          disabled={exporting}
          className="w-full py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Download className="w-4 h-4" />
          <span>{exporting ? t.export.exporting : t.export.exportBtn}</span>
        </button>

        {resultPath && (
          <div className="p-3 rounded-xl border text-xs space-y-2" style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}>
            <div className="flex items-center gap-1.5 font-semibold" style={{ color: 'var(--accent)' }}>
              <CheckCircle2 className="w-4 h-4" />
              <span>{t.export.exportSuccess}</span>
            </div>
            <div className="truncate opacity-80">{resultPath}</div>
            <button
              onClick={() => window.milibro.export.showInFolder(resultPath)}
              className="px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{t.common.openFolder}</span>
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl border text-xs text-red-500" style={{ borderColor: 'var(--danger)' }}>
            {errorMsg}
          </div>
        )}
      </div>

      {/* Right Live Editorial Preview */}
      <div className="flex-1 flex flex-col min-w-0 p-6 overflow-hidden">
        <div className="text-xs font-semibold mb-3" style={{ color: 'var(--text-secondary)' }}>
          {t.export.previewTitle}
        </div>
        <div className="flex-1 rounded-2xl border overflow-hidden shadow-inner bg-white" style={{ borderColor: 'var(--border)' }}>
          <iframe
            title="Book Preview"
            srcDoc={previewHtml}
            className="w-full h-full border-0 bg-white"
          />
        </div>
      </div>
    </div>
  )
}
