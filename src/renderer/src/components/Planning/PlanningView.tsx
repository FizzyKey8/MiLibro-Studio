import React, { useState } from 'react'
import { MapPin, Plus, ScrollText, Trash2 } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import type { LocationCard, PlotCard, PlotStatus } from '@shared/types'

export const PlanningView: React.FC = () => {
  const {
    config,
    chapters,
    locations,
    plotCards,
    saveLocation,
    deleteLocation,
    savePlotCard,
    deletePlotCard
  } = useAppStore()
  const t = getTranslations(config.locale)

  const [tab, setTab] = useState<'locations' | 'plot'>('plot')

  const handleAddLocation = async () => {
    await saveLocation({
      id: '',
      name: t.planning.newLocation,
      category: 'Ciudad',
      summary: '',
      details: '',
      tags: [],
      updatedAt: new Date().toISOString()
    } satisfies LocationCard)
  }

  const handleAddPlotCard = async () => {
    await savePlotCard({
      id: '',
      title: t.planning.newPlotCard,
      act: 'Acto I',
      status: 'idea',
      summary: '',
      order: plotCards.length,
      updatedAt: new Date().toISOString()
    } satisfies PlotCard)
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div
        className="px-6 py-3 border-b flex items-center justify-between"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('plot')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: tab === 'plot' ? 'var(--accent-soft)' : 'transparent',
              color: tab === 'plot' ? 'var(--accent)' : 'var(--text-secondary)'
            }}
          >
            <ScrollText className="w-4 h-4" />
            <span>{t.planning.plotTab}</span>
          </button>

          <button
            onClick={() => setTab('locations')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: tab === 'locations' ? 'var(--accent-soft)' : 'transparent',
              color: tab === 'locations' ? 'var(--accent)' : 'var(--text-secondary)'
            }}
          >
            <MapPin className="w-4 h-4" />
            <span>{t.planning.locationsTab}</span>
          </button>
        </div>

        <button
          onClick={tab === 'plot' ? handleAddPlotCard : handleAddLocation}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{tab === 'plot' ? t.planning.newPlotCard : t.planning.newLocation}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {tab === 'plot' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-6xl mx-auto">
            {plotCards.map((card) => (
              <div
                key={card.id}
                className="rounded-2xl border p-4 space-y-3"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={card.act}
                    onChange={(e) => savePlotCard({ ...card, act: e.target.value })}
                    className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-transparent border outline-none w-28"
                    style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                  />
                  <div className="flex items-center gap-1.5">
                    <select
                      value={card.status}
                      onChange={(e) => savePlotCard({ ...card, status: e.target.value as PlotStatus })}
                      className="text-[11px] px-2 py-0.5 rounded border outline-none cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                    >
                      <option value="idea">{t.planning.statuses.idea}</option>
                      <option value="draft">{t.planning.statuses.draft}</option>
                      <option value="written">{t.planning.statuses.written}</option>
                      <option value="revised">{t.planning.statuses.revised}</option>
                    </select>
                    <button
                      onClick={() => deletePlotCard(card.id)}
                      className="p-1 text-red-500 hover:bg-red-500/10 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={card.title}
                  onChange={(e) => savePlotCard({ ...card, title: e.target.value })}
                  placeholder={t.planning.plotTitle}
                  className="w-full text-sm font-bold bg-transparent outline-none"
                />

                <textarea
                  rows={3}
                  value={card.summary}
                  onChange={(e) => savePlotCard({ ...card, summary: e.target.value })}
                  placeholder={t.planning.plotSummary}
                  className="w-full text-xs leading-relaxed p-2.5 rounded-xl border outline-none resize-none"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                />

                <select
                  value={card.linkedChapterId ?? ''}
                  onChange={(e) => savePlotCard({ ...card, linkedChapterId: e.target.value || undefined })}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border outline-none cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                >
                  <option value="">{t.planning.plotLinkedChapter}: {t.common.none}</option>
                  {chapters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.title}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-6xl mx-auto">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className="rounded-2xl border p-4 space-y-3"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={loc.category}
                    onChange={(e) => saveLocation({ ...loc, category: e.target.value })}
                    placeholder={t.planning.locationCategory}
                    className="text-[11px] font-semibold px-2 py-0.5 rounded border bg-transparent outline-none w-36"
                    style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                  />
                  <button
                    onClick={() => deleteLocation(loc.id)}
                    className="p-1 text-red-500 hover:bg-red-500/10 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={loc.name}
                  onChange={(e) => saveLocation({ ...loc, name: e.target.value })}
                  placeholder={t.planning.locationName}
                  className="w-full text-sm font-bold bg-transparent outline-none"
                />

                <input
                  type="text"
                  value={loc.summary}
                  onChange={(e) => saveLocation({ ...loc, summary: e.target.value })}
                  placeholder={t.planning.locationSummary}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border outline-none"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                />

                <textarea
                  rows={4}
                  value={loc.details}
                  onChange={(e) => saveLocation({ ...loc, details: e.target.value })}
                  placeholder={t.planning.locationDetails}
                  className="w-full text-xs leading-relaxed p-2.5 rounded-xl border outline-none resize-none"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
