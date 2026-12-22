import React, { useEffect, useState } from 'react'
import { diffWords } from 'diff'
import { Plus, RotateCcw, X } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import type { Chapter, ChapterSnapshot } from '@shared/types'

interface Props {
  chapter: Chapter
  onClose: () => void
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

export const SnapshotsDrawer: React.FC<Props> = ({ chapter, onClose }) => {
  const { config, activeBook, restoreChapterFromSnapshot } = useAppStore()
  const t = getTranslations(config.locale)

  const [snapshots, setSnapshots] = useState<ChapterSnapshot[]>([])
  const [label, setLabel] = useState('')
  const [selected, setSelected] = useState<ChapterSnapshot | null>(null)

  const loadSnapshots = async () => {
    if (!activeBook) return
    const list = await window.milibro.snapshots.list(activeBook.id, chapter.id)
    setSnapshots(list)
    if (list.length > 0 && !selected) {
      setSelected(list[0])
    }
  }

  useEffect(() => {
    setSelected(null)
    loadSnapshots()
  }, [chapter.id])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeBook) return
    const snap = await window.milibro.snapshots.create(
      activeBook.id,
      chapter.id,
      label.trim() || new Date().toLocaleString()
    )
    setLabel('')
    setSnapshots((prev) => [snap, ...prev])
    setSelected(snap)
  }

  const handleRestore = async (snap: ChapterSnapshot) => {
    if (!activeBook) return
    const restored = await window.milibro.snapshots.restore(activeBook.id, chapter.id, snap.id)
    restoreChapterFromSnapshot(restored)
  }

  const diffParts = selected
    ? diffWords(stripHtml(selected.contentHtml), stripHtml(chapter.contentHtml))
    : []

  return (
    <aside
      className="w-88 shrink-0 border-l flex flex-col h-full"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      <div className="p-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
        <span className="text-sm font-semibold">{t.snapshots.title}</span>
        <button onClick={onClose} className="p-1 rounded hover:opacity-75 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleCreate} className="p-3 border-b flex gap-2" style={{ borderColor: 'var(--border)' }}>
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t.snapshots.labelPlaceholder}
          className="flex-1 px-2.5 py-1.5 rounded-lg border text-xs outline-none"
          style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
        />
        <button
          type="submit"
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t.snapshots.create}</span>
        </button>
      </form>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {snapshots.length === 0 ? (
          <p className="text-xs text-center py-6" style={{ color: 'var(--text-muted)' }}>
            {t.snapshots.empty}
          </p>
        ) : (
          snapshots.map((snap) => {
            const active = selected?.id === snap.id
            return (
              <div
                key={snap.id}
                onClick={() => setSelected(snap)}
                className="p-2.5 rounded-xl border cursor-pointer transition"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-app)'
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">{snap.label}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleRestore(snap)
                    }}
                    className="px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t.snapshots.restore}</span>
                  </button>
                </div>
                <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  {new Date(snap.createdAt).toLocaleString()} · {snap.wordCount.toLocaleString()} {t.common.words}
                </div>
              </div>
            )
          })
        )}

        {selected && (
          <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="text-[11px] font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
              {t.snapshots.comparingWith}
            </div>
            <div
              className="p-3 rounded-xl border text-xs leading-relaxed max-h-64 overflow-y-auto"
              style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
            >
              {diffParts.map((part, i) => (
                <span
                  key={i}
                  style={{
                    backgroundColor: part.added
                      ? 'rgba(34, 197, 94, 0.25)'
                      : part.removed
                        ? 'rgba(239, 68, 68, 0.25)'
                        : 'transparent',
                    textDecoration: part.removed ? 'line-through' : 'none'
                  }}
                >
                  {part.value}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
