import React, { useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import type { AiAutocompleteConfig, AiProvider } from '@shared/types'

interface Props {
  onClose: () => void
}

const PROVIDER_DEFAULTS: Record<AiProvider, { baseUrl: string; model: string }> = {
  none: { baseUrl: '', model: '' },
  ollama: { baseUrl: 'http://localhost:11434', model: 'llama3.2' },
  openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  gemini: { baseUrl: 'https://generativelanguage.googleapis.com', model: 'gemini-2.5-flash' }
}

export const AutocompleteSettingsModal: React.FC<Props> = ({ onClose }) => {
  const {
    config,
    setSpellcheckEnabled,
    setAutocompleteEnabled,
    setAiAutocompleteConfig
  } = useAppStore()
  const t = getTranslations(config.locale)

  const [ai, setAi] = useState<AiAutocompleteConfig>(
    config.aiAutocomplete ?? {
      provider: 'none',
      baseUrl: 'http://localhost:11434',
      model: 'llama3.2',
      apiKey: '',
      autoTriggerOnPause: false
    }
  )

  const handleProviderChange = (provider: AiProvider) => {
    const preset = PROVIDER_DEFAULTS[provider]
    setAi({
      ...ai,
      provider,
      baseUrl: preset.baseUrl || ai.baseUrl,
      model: preset.model || ai.model
    })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    await setAiAutocompleteConfig(ai)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h3 className="text-sm font-bold">{t.manuscript.editorTools.settingsTitle}</h3>
          </div>
          <button type="button" onClick={onClose} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.spellcheckEnabled !== false}
              onChange={(e) => setSpellcheckEnabled(e.target.checked)}
            />
            <span>{t.manuscript.editorTools.enableSpellcheck}</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.autocompleteEnabled !== false}
              onChange={(e) => setAutocompleteEnabled(e.target.checked)}
            />
            <span>{t.manuscript.editorTools.enableAutocomplete}</span>
          </label>
        </div>

        <div className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
          <div>
            <label className="block text-xs font-semibold mb-1">{t.manuscript.editorTools.aiProvider}</label>
            <select
              value={ai.provider}
              onChange={(e) => handleProviderChange(e.target.value as AiProvider)}
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none cursor-pointer"
              style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
            >
              <option value="none">{t.manuscript.editorTools.providers.none}</option>
              <option value="ollama">{t.manuscript.editorTools.providers.ollama}</option>
              <option value="openai">{t.manuscript.editorTools.providers.openai}</option>
              <option value="gemini">{t.manuscript.editorTools.providers.gemini}</option>
            </select>
          </div>

          {ai.provider !== 'none' && (
            <>
              {ai.provider !== 'gemini' && (
                <div>
                  <label className="block text-xs font-medium mb-1">{t.manuscript.editorTools.baseUrl}</label>
                  <input
                    type="text"
                    value={ai.baseUrl}
                    onChange={(e) => setAi({ ...ai, baseUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium mb-1">{t.manuscript.editorTools.model}</label>
                <input
                  type="text"
                  value={ai.model}
                  onChange={(e) => setAi({ ...ai, model: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                />
              </div>

              {ai.provider !== 'ollama' && (
                <div>
                  <label className="block text-xs font-medium mb-1">{t.manuscript.editorTools.apiKey}</label>
                  <input
                    type="password"
                    value={ai.apiKey}
                    onChange={(e) => setAi({ ...ai, apiKey: e.target.value })}
                    placeholder="sk-... / AIza..."
                    className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                  />
                </div>
              )}

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={ai.autoTriggerOnPause}
                  onChange={(e) => setAi({ ...ai, autoTriggerOnPause: e.target.checked })}
                />
                <span>{t.manuscript.editorTools.autoTrigger}</span>
              </label>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border text-xs cursor-pointer"
            style={{ borderColor: 'var(--border)' }}
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {t.common.save}
          </button>
        </div>
      </form>
    </div>
  )
}
