import React, { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  FilePlus,
  FileUp,
  Trash2
} from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import type { Chapter, ChapterSection } from '@shared/types'

export const ChapterTree: React.FC = () => {
  const {
    config,
    chapters,
    activeChapterId,
    selectChapter,
    createChapter,
    deleteChapter,
    reorderChapters,
    duplicateChapter,
    importFileAsChapters
  } = useAppStore()
  const t = getTranslations(config.locale)

  const [collapsed, setCollapsed] = useState<Record<ChapterSection, boolean>>({
    front: false,
    body: false,
    back: false
  })

  const sections: Array<{ key: ChapterSection; label: string; addLabel: string; defaultTitle: string }> = [
    { key: 'front', label: t.manuscript.frontMatter, addLabel: t.manuscript.addFront, defaultTitle: 'Prólogo' },
    { key: 'body', label: t.manuscript.bodyMatter, addLabel: t.manuscript.addChapter, defaultTitle: 'Nuevo capítulo' },
    { key: 'back', label: t.manuscript.backMatter, addLabel: t.manuscript.addBack, defaultTitle: 'Epílogo' }
  ]

  const moveChapter = async (chapter: Chapter, dir: -1 | 1) => {
    const idx = chapters.findIndex((c) => c.id === chapter.id)
    const targetIdx = idx + dir
    if (idx < 0 || targetIdx < 0 || targetIdx >= chapters.length) return
    const copy = [...chapters]
    const [removed] = copy.splice(idx, 1)
    copy.splice(targetIdx, 0, removed)
    await reorderChapters(copy.map((c) => c.id))
  }

  return (
    <aside
      className="w-68 shrink-0 border-r flex flex-col h-full select-none"
      style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border)' }}
    >
      <div className="p-3 border-b flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
        <button
          onClick={() => createChapter(`${t.manuscript.bodyMatter} ${chapters.length + 1}`, 'body')}
          className="flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <FilePlus className="w-3.5 h-3.5" />
          <span>{t.manuscript.addChapter}</span>
        </button>

        <button
          onClick={() => importFileAsChapters()}
          className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)' }}
          title={t.manuscript.importChapters}
        >
          <FileUp className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-3">
        {sections.map((sec) => {
          const items = chapters.filter((c) => c.section === sec.key)
          const isCollapsed = collapsed[sec.key]
          return (
            <div key={sec.key}>
              <div className="flex items-center justify-between px-2 py-1">
                <button
                  onClick={() => setCollapsed((s) => ({ ...s, [sec.key]: !s[sec.key] }))}
                  className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  <span>{sec.label}</span>
                </button>
                <button
                  onClick={() => createChapter(sec.defaultTitle, sec.key)}
                  className="text-xs px-1.5 py-0.5 rounded hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                  title={sec.addLabel}
                >
                  +
                </button>
              </div>

              {!isCollapsed && (
                <div className="space-y-0.5 mt-1">
                  {items.map((ch) => {
                    const active = ch.id === activeChapterId
                    return (
                      <div
                        key={ch.id}
                        onClick={() => selectChapter(ch.id)}
                        className="group px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 cursor-pointer transition"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                          color: active ? 'var(--accent)' : 'var(--text-primary)'
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium truncate">{ch.title || 'Sin título'}</div>
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                            {ch.wordCount.toLocaleString()} {t.common.words}
                          </div>
                        </div>

                        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              moveChapter(ch, -1)
                            }}
                            className="p-1 rounded hover:bg-black/10 cursor-pointer"
                            title={t.manuscript.moveUp}
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              moveChapter(ch, 1)
                            }}
                            className="p-1 rounded hover:bg-black/10 cursor-pointer"
                            title={t.manuscript.moveDown}
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              duplicateChapter(ch.id)
                            }}
                            className="p-1 rounded hover:bg-black/10 cursor-pointer"
                            title={t.manuscript.duplicate}
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          {chapters.length > 1 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                if (window.confirm(t.common.confirmDelete)) {
                                  deleteChapter(ch.id)
                                }
                              }}
                              className="p-1 rounded hover:bg-red-500/20 text-red-500 cursor-pointer"
                              title={t.common.delete}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </aside>
  )
}
