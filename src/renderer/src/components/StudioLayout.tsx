import React from 'react'
import {
  ArrowLeft,
  BookText,
  Download,
  Globe,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  Target,
  Users
} from 'lucide-react'
import { useAppStore, type StudioTab } from '../store/useAppStore'
import { getTranslations } from '../i18n'
import { ChapterTree } from './Manuscript/ChapterTree'
import { EditorialEditor } from './Manuscript/EditorialEditor'
import { CharactersView } from './Characters/CharactersView'
import { PlanningView } from './Planning/PlanningView'
import { GoalsView } from './Goals/GoalsView'
import { ExportView } from './Export/ExportView'
import type { UiTheme } from '@shared/types'

export const StudioLayout: React.FC = () => {
  const {
    config,
    activeBook,
    activeTab,
    focusMode,
    saveStatus,
    analysisResult,
    setActiveTab,
    setFocusMode,
    setTheme,
    setLocale,
    closeBook
  } = useAppStore()
  const t = getTranslations(config.locale)

  if (!activeBook) return null

  const navItems: Array<{ id: StudioTab; label: string; icon: React.ReactNode }> = [
    { id: 'manuscript', label: t.studio.manuscript, icon: <BookText className="w-4 h-4" /> },
    { id: 'characters', label: t.studio.characters, icon: <Users className="w-4 h-4" /> },
    { id: 'planning', label: t.studio.planning, icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'goals', label: t.studio.goals, icon: <Target className="w-4 h-4" /> },
    { id: 'export', label: t.studio.export, icon: <Download className="w-4 h-4" /> }
  ]

  const cycleTheme = () => {
    const order: UiTheme[] = ['light', 'sepia', 'dark']
    const next = order[(order.indexOf(config.uiTheme) + 1) % order.length]
    setTheme(next)
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-app)' }}>
      {/* Top Studio Header */}
      {!focusMode && (
        <header
          className="h-12 px-4 flex items-center justify-between border-b shrink-0"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={closeBook}
              className="px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 hover:opacity-80 cursor-pointer border"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-app)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.studio.backToLibrary}</span>
            </button>

            <span className="font-semibold text-sm truncate max-w-xs">{activeBook.title}</span>

            <span className="text-xs px-2 py-0.5 rounded-full" style={{ color: 'var(--text-muted)' }}>
              {saveStatus === 'saving'
                ? t.common.saving
                : saveStatus === 'dirty'
                  ? t.common.unsaved
                  : t.common.saved}
            </span>
          </div>

          <nav className="flex items-center gap-1">
            {navItems.map((item) => {
              const active = activeTab === item.id
              const suggestionCount =
                item.id === 'characters' && analysisResult
                  ? analysisResult.suggestedCharacters.length + analysisResult.suggestedRelationships.length
                  : 0
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)'
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {suggestionCount > 0 && (
                    <span
                      className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none text-white"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      {suggestionCount}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          <div className="flex items-center gap-2">
            {activeTab === 'manuscript' && (
              <button
                onClick={() => setFocusMode(true)}
                className="px-2.5 py-1 rounded-lg text-xs flex items-center gap-1.5 border cursor-pointer hover:opacity-80"
                style={{ borderColor: 'var(--border)' }}
                title={t.studio.focusMode}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t.studio.focusMode}</span>
              </button>
            )}

            <button
              onClick={cycleTheme}
              className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--border)' }}
              title={t.common.theme}
            >
              {config.uiTheme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={() => setLocale(config.locale === 'es' ? 'en' : 'es')}
              className="px-2 py-1 rounded-lg text-xs font-medium border flex items-center gap-1 cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--border)' }}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{config.locale.toUpperCase()}</span>
            </button>
          </div>
        </header>
      )}

      {focusMode && (
        <button
          onClick={() => setFocusMode(false)}
          className="fixed top-4 right-4 z-40 px-3 py-1.5 rounded-full text-xs font-medium border shadow-sm flex items-center gap-1.5 cursor-pointer opacity-70 hover:opacity-100"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border)',
            color: 'var(--text-primary)'
          }}
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>{t.studio.exitFocus}</span>
        </button>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {activeTab === 'manuscript' && (
          <>
            {!focusMode && <ChapterTree />}
            <EditorialEditor />
          </>
        )}
        {activeTab === 'characters' && <CharactersView />}
        {activeTab === 'planning' && <PlanningView />}
        {activeTab === 'goals' && <GoalsView />}
        {activeTab === 'export' && <ExportView />}
      </div>
    </div>
  )
}
