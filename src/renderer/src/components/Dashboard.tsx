import React, { useState } from 'react'
import { BookOpen, FileUp, Globe, Moon, Plus, Sun, Trash2, Sparkles, X } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { getTranslations } from '../i18n'
import type { UiTheme } from '@shared/types'

export const Dashboard: React.FC = () => {
  const {
    config,
    books,
    loadingBooks,
    setLocale,
    setTheme,
    createBook,
    openBook,
    deleteBook,
    importFileAsBook
  } = useAppStore()
  const t = getTranslations(config.locale)

  const [showCreate, setShowCreate] = useState(false)
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [author, setAuthor] = useState('')
  const [wordGoal, setWordGoal] = useState(50000)
  const [importing, setImporting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    await createBook({
      title: title.trim() || t.dashboard.untitled,
      subtitle: subtitle.trim(),
      author: author.trim(),
      language: config.locale,
      wordGoal: Number(wordGoal) || 50000
    })
    setShowCreate(false)
    setTitle('')
    setSubtitle('')
    setAuthor('')
  }

  const handleImport = async () => {
    setErrorMsg(null)
    setImporting(true)
    try {
      const res = await importFileAsBook()
      if (res.error) setErrorMsg(res.error)
    } finally {
      setImporting(false)
    }
  }

  const cycleTheme = () => {
    const order: UiTheme[] = ['light', 'sepia', 'dark']
    const next = order[(order.indexOf(config.uiTheme) + 1) % order.length]
    setTheme(next)
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}>
      {/* Top Bar */}
      <header
        className="px-8 py-4 flex items-center justify-between border-b"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold shadow-sm"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight leading-tight">{t.appName}</h1>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {t.appTagline}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={cycleTheme}
            className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-app)' }}
            title={t.common.theme}
          >
            {config.uiTheme === 'dark' ? (
              <Moon className="w-3.5 h-3.5" />
            ) : (
              <Sun className="w-3.5 h-3.5" />
            )}
            <span>{t.common[config.uiTheme]}</span>
          </button>

          <button
            onClick={() => setLocale(config.locale === 'es' ? 'en' : 'es')}
            className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-app)' }}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{config.locale.toUpperCase()}</span>
          </button>
        </div>
      </header>

      {/* Main Library Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-8 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{t.dashboard.library}</h2>
            <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {t.dashboard.importHint}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleImport}
              disabled={importing}
              className="px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 border transition hover:opacity-85 cursor-pointer disabled:opacity-50"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)' }}
            >
              <FileUp className="w-4 h-4" />
              <span>{importing ? t.common.loading : t.dashboard.importFile}</span>
            </button>

            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center gap-2 shadow-sm transition hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-4 h-4" />
              <span>{t.dashboard.newBook}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            className="mb-6 px-4 py-3 rounded-xl border text-sm flex items-center justify-between"
            style={{ borderColor: 'var(--danger)', color: 'var(--danger)', backgroundColor: 'var(--bg-surface)' }}
          >
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {loadingBooks ? (
          <div className="py-20 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            {t.common.loading}
          </div>
        ) : books.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-14 text-center max-w-xl mx-auto mt-10"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)' }}
          >
            <div
              className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Sparkles className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-semibold mb-2">{t.dashboard.emptyTitle}</h3>
            <p className="text-sm mb-6 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.dashboard.emptyDesc}
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={handleImport}
                className="px-4 py-2 rounded-xl text-sm font-medium border cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                {t.dashboard.importFile}
              </button>
              <button
                onClick={() => setShowCreate(true)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {t.dashboard.newBook}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {books.map((book) => (
              <div
                key={book.id}
                onClick={() => openBook(book.id)}
                className="group rounded-2xl border overflow-hidden flex flex-col cursor-pointer transition-all hover:shadow-md"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
              >
                <div
                  className="h-44 relative flex items-center justify-center overflow-hidden border-b"
                  style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border)' }}
                >
                  {book.coverAsset ? (
                    <img
                      src={`milibro-asset://${book.id}/${book.coverAsset}`}
                      alt={book.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="px-6 text-center">
                      <div className="font-serif text-lg font-bold line-clamp-2">{book.title}</div>
                      {book.author && (
                        <div className="text-xs mt-1 uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                          {book.author}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      if (window.confirm(t.dashboard.deleteBookConfirm)) {
                        deleteBook(book.id)
                      }
                    }}
                    className="absolute top-3 right-3 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition bg-black/50 text-white hover:bg-red-600 cursor-pointer"
                    title={t.common.delete}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-semibold text-base line-clamp-1">{book.title}</h3>
                    {book.author && (
                      <p className="text-xs mt-0.5 line-clamp-1" style={{ color: 'var(--text-secondary)' }}>
                        {book.author}
                      </p>
                    )}
                  </div>

                  <div
                    className="mt-4 pt-3 border-t flex items-center justify-between text-xs"
                    style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                  >
                    <span>
                      {book.totalWords.toLocaleString()} {t.common.words} · {book.chapterCount} {t.common.chapters}
                    </span>
                    <span>{new Date(book.updatedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Create Book Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl border p-6 shadow-xl"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">{t.dashboard.createModalTitle}</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">{t.dashboard.bookTitle}</label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.dashboard.untitled}
                  className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">{t.dashboard.bookSubtitle}</label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">{t.dashboard.bookAuthor}</label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                    style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{t.dashboard.wordGoal}</label>
                  <input
                    type="number"
                    min={500}
                    step={500}
                    value={wordGoal}
                    onChange={(e) => setWordGoal(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                    style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl text-sm border cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {t.common.create}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
