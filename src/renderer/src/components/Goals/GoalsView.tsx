import React from 'react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'

export const GoalsView: React.FC = () => {
  const { config, activeBook, chapters, updateActiveBook } = useAppStore()
  const t = getTranslations(config.locale)

  if (!activeBook) return null

  const totalWords = chapters.reduce((sum, ch) => sum + ch.wordCount, 0)
  const estimatedPages = Math.max(1, Math.round(totalWords / 250))
  const bookProgress = Math.min(100, Math.round((totalWords / Math.max(1, activeBook.wordGoal)) * 100))

  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const todayWords = activeBook.dailyStats?.[todayKey] ?? 0
  const dailyProgress = Math.min(100, Math.round((todayWords / Math.max(1, activeBook.dailyWordGoal)) * 100))

  const days = Array.from({ length: 14 }, (_, idx) => {
    const d = new Date()
    d.setDate(d.getDate() - (13 - idx))
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return {
      key,
      label: `${d.getDate()}/${d.getMonth() + 1}`,
      words: activeBook.dailyStats?.[key] ?? 0
    }
  })
  const maxDayWords = Math.max(1, activeBook.dailyWordGoal, ...days.map((d) => d.words))

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <h2 className="text-xl font-bold">{t.goals.title}</h2>

        {/* Summary KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t.goals.totalWords}</div>
            <div className="text-2xl font-bold mt-1">{totalWords.toLocaleString()}</div>
          </div>
          <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t.goals.estimatedPages}</div>
            <div className="text-2xl font-bold mt-1">~{estimatedPages.toLocaleString()}</div>
          </div>
          <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t.goals.dailyGoal}</div>
            <input
              type="number"
              min={100}
              step={100}
              value={activeBook.dailyWordGoal}
              onChange={(e) => updateActiveBook({ dailyWordGoal: Math.max(100, Number(e.target.value) || 500) })}
              className="text-2xl font-bold mt-1 bg-transparent outline-none w-full"
            />
          </div>
          <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t.goals.bookGoal}</div>
            <input
              type="number"
              min={500}
              step={500}
              value={activeBook.wordGoal}
              onChange={(e) => updateActiveBook({ wordGoal: Math.max(500, Number(e.target.value) || 50000) })}
              className="text-2xl font-bold mt-1 bg-transparent outline-none w-full"
            />
          </div>
        </div>

        {/* Progress Bars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
            <div className="flex justify-between text-xs font-semibold mb-2">
              <span>{t.goals.todayProgress}</span>
              <span>{todayWords.toLocaleString()} / {activeBook.dailyWordGoal.toLocaleString()} ({dailyProgress}%)</span>
            </div>
            <div className="h-3 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-app)' }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${dailyProgress}%`, backgroundColor: 'var(--accent)' }} />
            </div>
          </div>

          <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
            <div className="flex justify-between text-xs font-semibold mb-2">
              <span>{t.goals.overallProgress}</span>
              <span>{totalWords.toLocaleString()} / {activeBook.wordGoal.toLocaleString()} ({bookProgress}%)</span>
            </div>
            <div className="h-3 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-app)' }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${bookProgress}%`, backgroundColor: 'var(--accent)' }} />
            </div>
          </div>
        </div>

        {/* 14-day Bar Chart */}
        <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
          <h3 className="text-sm font-semibold mb-4">{t.goals.last14Days}</h3>
          <div className="h-44 flex items-end gap-2">
            {days.map((d) => {
              const pct = Math.max(4, Math.round((d.words / maxDayWords) * 100))
              return (
                <div key={d.key} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {d.words > 0 ? d.words : ''}
                  </div>
                  <div
                    className="w-full rounded-t-md transition-all"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: d.words >= activeBook.dailyWordGoal ? 'var(--accent)' : 'var(--accent-soft)'
                    }}
                  />
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{d.label}</div>
                </div>
              )
            })}
          </div>
        </div>

        {/* By Chapter */}
        <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
          <h3 className="text-sm font-semibold mb-3">{t.goals.byChapter}</h3>
          <div className="space-y-2">
            {chapters.map((ch) => (
              <div key={ch.id} className="flex items-center justify-between text-xs py-1.5 border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
                <span className="font-medium truncate pr-4">{ch.title}</span>
                <span style={{ color: 'var(--text-secondary)' }}>
                  {ch.wordCount.toLocaleString()} {t.common.words}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
