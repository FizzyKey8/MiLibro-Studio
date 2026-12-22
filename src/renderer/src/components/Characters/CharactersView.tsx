import React, { useState } from 'react'
import { Network, Plus, Search, Sparkles, UserSquare2 } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import { CharacterProfileEditor } from './CharacterProfileEditor'
import { RelationshipDiagram } from './RelationshipDiagram'
import { SuggestionsPanel } from './SuggestionsPanel'
import type { Character, CharacterRole } from '@shared/types'

const ROLE_COLORS: Record<CharacterRole, string> = {
  protagonist: '#0f766e',
  antagonist: '#dc2626',
  supporting: '#2563eb',
  minor: '#6b7280'
}

export const CharactersView: React.FC = () => {
  const {
    config,
    characters,
    analysisResult,
    saveCharacter,
    analyzeManuscript,
    setAutoAnalyzeCharacters
  } = useAppStore()
  const t = getTranslations(config.locale)

  const [subTab, setSubTab] = useState<'profiles' | 'diagram'>('profiles')
  const [selectedId, setSelectedId] = useState<string | null>(characters[0]?.id ?? null)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<CharacterRole | 'all'>('all')
  const [showSuggestions, setShowSuggestions] = useState(false)

  const suggestionCount = analysisResult
    ? analysisResult.suggestedCharacters.length + analysisResult.suggestedRelationships.length
    : 0

  const filtered = characters.filter((c) => {
    const matchesSearch =
      !search.trim() ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.alias.toLowerCase().includes(search.toLowerCase())
    const matchesRole = roleFilter === 'all' || c.role === roleFilter
    return matchesSearch && matchesRole
  })

  const handleCreateCharacter = async () => {
    const created = await saveCharacter({
      id: '',
      name: config.locale === 'en' ? 'New Character' : 'Nuevo personaje',
      alias: '',
      role: 'supporting',
      age: '',
      appearance: '',
      personality: '',
      biography: '',
      arc: '',
      notes: '',
      tags: [],
      color: ROLE_COLORS.supporting,
      updatedAt: new Date().toISOString()
    } satisfies Character)
    setSelectedId(created.id)
    setSubTab('profiles')
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Characters Sub-header */}
      <div
        className="px-6 py-3 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSubTab('profiles')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
            style={{
              backgroundColor: subTab === 'profiles' ? 'var(--accent-soft)' : 'transparent',
              color: subTab === 'profiles' ? 'var(--accent)' : 'var(--text-secondary)'
            }}
          >
            <UserSquare2 className="w-4 h-4" />
            <span>{t.characters.profilesTab}</span>
          </button>

          <button
            onClick={() => setSubTab('diagram')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
            style={{
              backgroundColor: subTab === 'diagram' ? 'var(--accent-soft)' : 'transparent',
              color: subTab === 'diagram' ? 'var(--accent)' : 'var(--text-secondary)'
            }}
          >
            <Network className="w-4 h-4" />
            <span>{t.characters.diagramTab}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {subTab === 'profiles' && (
            <>
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              >
                <Search className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.common.search}
                  className="bg-transparent outline-none w-36"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as CharacterRole | 'all')}
                className="px-2.5 py-1 rounded-lg border text-xs outline-none cursor-pointer"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              >
                <option value="all">{t.common.all}</option>
                <option value="protagonist">{t.characters.roles.protagonist}</option>
                <option value="antagonist">{t.characters.roles.antagonist}</option>
                <option value="supporting">{t.characters.roles.supporting}</option>
                <option value="minor">{t.characters.roles.minor}</option>
              </select>
            </>
          )}

          <label
            className="hidden lg:flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-lg border cursor-pointer select-none"
            style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
          >
            <input
              type="checkbox"
              checked={config.autoAnalyzeCharacters !== false}
              onChange={(e) => setAutoAnalyzeCharacters(e.target.checked)}
            />
            <span>{t.characters.suggestions.autoAnalyze}</span>
          </label>

          <button
            onClick={() => {
              analyzeManuscript()
              setShowSuggestions(true)
            }}
            className="px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-85 transition"
            style={{
              borderColor: suggestionCount > 0 ? 'var(--accent)' : 'var(--border)',
              backgroundColor: suggestionCount > 0 ? 'var(--accent-soft)' : 'var(--bg-app)',
              color: suggestionCount > 0 ? 'var(--accent)' : 'var(--text-primary)'
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t.characters.suggestions.analyzeBtn}</span>
            {suggestionCount > 0 && (
              <span
                className="px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {suggestionCount}
              </span>
            )}
          </button>

          <button
            onClick={handleCreateCharacter}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.characters.newCharacter}</span>
          </button>
        </div>
      </div>

      {/* Content */}
      {subTab === 'profiles' ? (
        <CharacterProfileEditor
          characters={filtered}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onCreate={handleCreateCharacter}
        />
      ) : (
        <RelationshipDiagram
          onOpenProfile={(charId) => {
            setSelectedId(charId)
            setSubTab('profiles')
          }}
        />
      )}

      {showSuggestions && <SuggestionsPanel onClose={() => setShowSuggestions(false)} />}
    </div>
  )
}
