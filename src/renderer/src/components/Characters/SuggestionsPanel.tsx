import React from 'react'
import { Check, CheckCheck, RefreshCw, Sparkles, UserPlus, X } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import type { RelationshipType } from '@shared/types'

interface Props {
  onClose: () => void
}

const RELATION_COLORS: Record<RelationshipType, string> = {
  family: '#2563eb',
  ally: '#10b981',
  romance: '#e11d48',
  rival: '#dc2626',
  mentor: '#9333ea',
  custom: '#d97706'
}

export const SuggestionsPanel: React.FC<Props> = ({ onClose }) => {
  const {
    config,
    analysisResult,
    analyzeManuscript,
    acceptSuggestedCharacter,
    dismissSuggestedCharacter,
    acceptSuggestedRelationship,
    dismissSuggestedRelationship,
    acceptAllSuggestions
  } = useAppStore()
  const t = getTranslations(config.locale)

  const charSuggestions = analysisResult?.suggestedCharacters ?? []
  const relSuggestions = analysisResult?.suggestedRelationships ?? []
  const totalCount = charSuggestions.length + relSuggestions.length

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div
        className="w-full max-w-3xl max-h-[85vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">{t.characters.suggestions.panelTitle}</h3>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {charSuggestions.length} {t.characters.suggestions.charactersHeading.toLowerCase()} ·{' '}
                {relSuggestions.length} {t.characters.suggestions.relationshipsHeading.toLowerCase()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => analyzeManuscript()}
              className="px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-app)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t.characters.suggestions.reanalyze}</span>
            </button>

            {totalCount > 0 && (
              <button
                onClick={() => acceptAllSuggestions()}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{t.characters.suggestions.acceptAll}</span>
              </button>
            )}

            <button onClick={onClose} className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {totalCount === 0 ? (
            <div className="py-14 text-center space-y-2">
              <Sparkles className="w-10 h-10 mx-auto opacity-25" />
              <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                {t.characters.suggestions.empty}
              </p>
            </div>
          ) : (
            <>
              {/* Suggested Characters */}
              {charSuggestions.length > 0 && (
                <section className="space-y-3">
                  <h4
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t.characters.suggestions.charactersHeading} ({charSuggestions.length})
                  </h4>
                  <div className="space-y-2.5">
                    {charSuggestions.map((sug) => (
                      <div
                        key={sug.name}
                        className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                        style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold">{sug.name}</span>
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                            >
                              {t.characters.roles[sug.suggestedRole]}
                            </span>
                            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {sug.count} {t.characters.suggestions.mentions}
                            </span>
                          </div>

                          {sug.sampleContext && (
                            <p
                              className="text-xs italic line-clamp-2"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              “{sug.sampleContext}”
                            </p>
                          )}

                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {sug.chapters.map((ch) => (
                              <span
                                key={ch.id}
                                className="px-1.5 py-0.5 rounded text-[10px] border"
                                style={{
                                  borderColor: 'var(--border)',
                                  color: 'var(--text-muted)',
                                  backgroundColor: 'var(--bg-surface)'
                                }}
                              >
                                {ch.title}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => dismissSuggestedCharacter(sug.name)}
                            className="px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer hover:opacity-80"
                            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)' }}
                          >
                            {t.characters.suggestions.dismiss}
                          </button>
                          <button
                            onClick={() => acceptSuggestedCharacter(sug)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1 cursor-pointer hover:opacity-90"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{t.characters.suggestions.accept}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Suggested Relationships */}
              {relSuggestions.length > 0 && (
                <section className="space-y-3">
                  <h4
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t.characters.suggestions.relationshipsHeading} ({relSuggestions.length})
                  </h4>
                  <div className="space-y-2.5">
                    {relSuggestions.map((rel) => {
                      const color = RELATION_COLORS[rel.type] ?? '#6b7280'
                      return (
                        <div
                          key={rel.key}
                          className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                          style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold">
                                {rel.sourceName} ↔ {rel.targetName}
                              </span>
                              <span
                                className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
                                style={{ backgroundColor: color }}
                              >
                                {t.characters.diagram.types[rel.type]} · {rel.label}
                              </span>
                            </div>
                            <p
                              className="text-xs italic line-clamp-2"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              “{rel.evidence}”
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => dismissSuggestedRelationship(rel.key)}
                              className="px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer hover:opacity-80"
                              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)' }}
                            >
                              {t.characters.suggestions.dismiss}
                            </button>
                            <button
                              onClick={() => acceptSuggestedRelationship(rel)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1 cursor-pointer hover:opacity-90"
                              style={{ backgroundColor: color }}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{t.characters.suggestions.addRelation}</span>
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
