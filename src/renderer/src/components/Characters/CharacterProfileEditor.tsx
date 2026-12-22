import React, { useEffect, useMemo, useState } from 'react'
import { BookOpen, Camera, Save, Trash2, User } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import type { Character, CharacterRole } from '@shared/types'

interface Props {
  characters: Character[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onCreate: () => void
}

const PRESET_COLORS = ['#0f766e', '#2563eb', '#dc2626', '#9333ea', '#d97706', '#db2777', '#4b5563']

export const CharacterProfileEditor: React.FC<Props> = ({
  characters,
  selectedId,
  onSelect,
  onCreate
}) => {
  const { config, activeBook, chapters, saveCharacter, deleteCharacter } = useAppStore()
  const t = getTranslations(config.locale)

  const selected = useMemo(
    () => characters.find((c) => c.id === selectedId) ?? characters[0] ?? null,
    [characters, selectedId]
  )

  const [draft, setDraft] = useState<Character | null>(selected)
  const [tagsInput, setTagsInput] = useState('')
  const [savedToast, setSavedToast] = useState(false)

  useEffect(() => {
    setDraft(selected)
    setTagsInput(selected?.tags.join(', ') ?? '')
  }, [selected?.id])

  const appearances = useMemo(() => {
    if (!draft?.name.trim()) return []
    const terms = [draft.name.trim(), draft.alias.trim()].filter((v) => v.length >= 2)
    if (terms.length === 0) return []
    return chapters.filter((ch) => {
      const text = ch.contentHtml.replace(/<[^>]+>/g, ' ').toLowerCase()
      return terms.some((term) => text.includes(term.toLowerCase()))
    })
  }, [draft?.name, draft?.alias, chapters])

  if (!draft) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <User className="w-12 h-12 mb-3 opacity-30" />
        <h3 className="text-base font-semibold mb-1">{t.characters.empty}</h3>
        <p className="text-xs mb-4 max-w-md" style={{ color: 'var(--text-muted)' }}>
          {t.characters.emptyHint}
        </p>
        <button
          onClick={onCreate}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {t.characters.newCharacter}
        </button>
      </div>
    )
  }

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const parsedTags = tagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const saved = await saveCharacter({ ...draft, tags: parsedTags })
    setDraft(saved)
    setSavedToast(true)
    setTimeout(() => setSavedToast(false), 1800)
  }

  const handleUploadAvatar = async () => {
    if (!activeBook) return
    const filename = await window.milibro.characters.uploadAvatar(activeBook.id)
    if (filename) {
      const next = { ...draft, avatarAsset: filename }
      setDraft(next)
      await saveCharacter(next)
    }
  }

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Left Character List */}
      <aside
        className="w-68 shrink-0 border-r overflow-y-auto p-2 space-y-1"
        style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border)' }}
      >
        {characters.map((ch) => {
          const active = ch.id === draft.id
          return (
            <button
              key={ch.id}
              onClick={() => onSelect(ch.id)}
              className="w-full p-2.5 rounded-xl flex items-center gap-3 text-left cursor-pointer transition"
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent'
              }}
            >
              <div
                className="w-10 h-10 rounded-full shrink-0 overflow-hidden flex items-center justify-center text-white font-bold text-sm"
                style={{ backgroundColor: ch.color || '#0f766e' }}
              >
                {ch.avatarAsset && activeBook ? (
                  <img
                    src={`milibro-asset://${activeBook.id}/${ch.avatarAsset}`}
                    alt={ch.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (ch.name || '?').slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">{ch.name}</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                  {t.characters.roles[ch.role]}
                  {ch.alias ? ` · "${ch.alias}"` : ''}
                </div>
              </div>
            </button>
          )
        })}
      </aside>

      {/* Right Mini-Biography & Profile Form */}
      <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Header Card */}
          <div
            className="rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-4">
              <div className="relative">
                <div
                  className="w-20 h-20 rounded-2xl overflow-hidden flex items-center justify-center text-white text-2xl font-bold shadow-sm"
                  style={{ backgroundColor: draft.color || '#0f766e' }}
                >
                  {draft.avatarAsset && activeBook ? (
                    <img
                      src={`milibro-asset://${activeBook.id}/${draft.avatarAsset}`}
                      alt={draft.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (draft.name || '?').slice(0, 2).toUpperCase()
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleUploadAvatar}
                  className="absolute -bottom-1.5 -right-1.5 p-1.5 rounded-full border shadow-sm cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
                  title={t.characters.uploadAvatar}
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <h2 className="text-xl font-bold">{draft.name || 'Sin nombre'}</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {t.characters.roles[draft.role]}
                  {draft.age ? ` · ${draft.age}` : ''}
                </p>
                <div className="flex items-center gap-1.5 mt-2">
                  {PRESET_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setDraft({ ...draft, color: col })}
                      className="w-4 h-4 rounded-full cursor-pointer border-2"
                      style={{
                        backgroundColor: col,
                        borderColor: draft.color === col ? 'var(--text-primary)' : 'transparent'
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm(t.common.confirmDelete)) {
                    await deleteCharacter(draft.id)
                    onSelect(null)
                  }
                }}
                className="px-3 py-2 rounded-xl text-xs border text-red-500 flex items-center gap-1.5 cursor-pointer hover:bg-red-500/10"
                style={{ borderColor: 'var(--border)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.common.delete}</span>
              </button>

              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savedToast ? t.common.saved : t.common.save}</span>
              </button>
            </div>
          </div>

          {/* Core Identity */}
          <div
            className="rounded-2xl border p-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <div>
              <label className="block text-xs font-semibold mb-1">{t.characters.name}</label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t.characters.alias}</label>
              <input
                type="text"
                value={draft.alias}
                onChange={(e) => setDraft({ ...draft, alias: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t.characters.role}</label>
              <select
                value={draft.role}
                onChange={(e) => setDraft({ ...draft, role: e.target.value as CharacterRole })}
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none cursor-pointer"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              >
                <option value="protagonist">{t.characters.roles.protagonist}</option>
                <option value="antagonist">{t.characters.roles.antagonist}</option>
                <option value="supporting">{t.characters.roles.supporting}</option>
                <option value="minor">{t.characters.roles.minor}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t.characters.age}</label>
              <input
                type="text"
                value={draft.age}
                onChange={(e) => setDraft({ ...draft, age: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">{t.characters.tags}</label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              />
            </div>
          </div>

          {/* Mini-Biography */}
          <div
            className="rounded-2xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.characters.biography}</label>
              <textarea
                rows={6}
                value={draft.biography}
                onChange={(e) => setDraft({ ...draft, biography: e.target.value })}
                placeholder={t.characters.biographyPlaceholder}
                className="w-full px-3 py-2.5 rounded-xl border text-sm leading-relaxed outline-none resize-y"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">{t.characters.appearance}</label>
                <textarea
                  rows={3}
                  value={draft.appearance}
                  onChange={(e) => setDraft({ ...draft, appearance: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-sm outline-none resize-y"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">{t.characters.personality}</label>
                <textarea
                  rows={3}
                  value={draft.personality}
                  onChange={(e) => setDraft({ ...draft, personality: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-sm outline-none resize-y"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t.characters.arc}</label>
              <textarea
                rows={2}
                value={draft.arc}
                onChange={(e) => setDraft({ ...draft, arc: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none resize-y"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t.characters.notes}</label>
              <textarea
                rows={2}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none resize-y"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              />
            </div>
          </div>

          {/* Automatic Chapter Appearances */}
          <div
            className="rounded-2xl border p-5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold mb-3">
              <BookOpen className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>{t.characters.appearances}</span>
            </div>
            {appearances.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t.characters.noAppearances}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {appearances.map((ch) => (
                  <span
                    key={ch.id}
                    className="px-2.5 py-1 rounded-full text-xs font-medium"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    {ch.title}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
