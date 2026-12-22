import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps
} from '@xyflow/react'
import { LayoutGrid, Plus, Trash2, X } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import type { Character, CharacterRelationship, RelationshipType } from '@shared/types'

interface Props {
  onOpenProfile: (characterId: string) => void
}

const RELATION_COLORS: Record<RelationshipType, string> = {
  family: '#2563eb',
  ally: '#10b981',
  romance: '#e11d48',
  rival: '#dc2626',
  mentor: '#9333ea',
  custom: '#d97706'
}

interface CharacterNodeData extends Record<string, unknown> {
  character: Character
  bookId: string
  roleLabel: string
}

const CharacterNode: React.FC<NodeProps<Node<CharacterNodeData>>> = ({ data, selected }) => {
  const { character, bookId, roleLabel } = data
  return (
    <div
      className="px-3.5 py-2.5 rounded-2xl border shadow-sm min-w-[170px] flex items-center gap-3 transition"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: selected ? 'var(--accent)' : 'var(--border)',
        boxShadow: selected ? '0 0 0 2px var(--accent-soft)' : undefined
      }}
    >
      <Handle type="target" position={Position.Top} className="!w-2.5 !h-2.5" />
      <Handle type="source" position={Position.Bottom} className="!w-2.5 !h-2.5" />
      <Handle type="target" position={Position.Left} id="l-t" className="!w-2.5 !h-2.5" />
      <Handle type="source" position={Position.Right} id="r-s" className="!w-2.5 !h-2.5" />

      <div
        className="w-10 h-10 rounded-full shrink-0 overflow-hidden flex items-center justify-center text-white font-bold text-xs"
        style={{ backgroundColor: character.color || '#0f766e' }}
      >
        {character.avatarAsset ? (
          <img
            src={`milibro-asset://${bookId}/${character.avatarAsset}`}
            alt={character.name}
            className="w-full h-full object-cover"
          />
        ) : (
          (character.name || '?').slice(0, 2).toUpperCase()
        )}
      </div>

      <div className="min-w-0">
        <div className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
          {character.name}
        </div>
        <div className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
          {roleLabel}
        </div>
      </div>
    </div>
  )
}

const nodeTypes = { characterNode: CharacterNode }

export const RelationshipDiagram: React.FC<Props> = ({ onOpenProfile }) => {
  const { config, activeBook, characters, characterGraph, saveCharacterGraph } = useAppStore()
  const t = getTranslations(config.locale)

  const [inspectedCharId, setInspectedCharId] = useState<string | null>(null)
  const [editingRel, setEditingRel] = useState<CharacterRelationship | null>(null)

  const initialNodes = useMemo<Node<CharacterNodeData>[]>(() => {
    return characters.map((char, idx) => {
      const savedPos = characterGraph.positions[char.id]
      const angle = (idx / Math.max(1, characters.length)) * Math.PI * 2
      const defaultPos = {
        x: 340 + Math.cos(angle) * 230,
        y: 260 + Math.sin(angle) * 180
      }
      return {
        id: char.id,
        type: 'characterNode',
        position: savedPos ?? defaultPos,
        data: {
          character: char,
          bookId: activeBook?.id ?? '',
          roleLabel: t.characters.roles[char.role]
        }
      }
    })
  }, [characters, characterGraph.positions, activeBook?.id, config.locale])

  const initialEdges = useMemo<Edge[]>(() => {
    return characterGraph.relationships.map((rel) => {
      const color = RELATION_COLORS[rel.type] ?? '#6b7280'
      return {
        id: rel.id,
        source: rel.sourceId,
        target: rel.targetId,
        label: rel.label || t.characters.diagram.types[rel.type],
        animated: rel.type === 'romance' || rel.type === 'rival',
        style: { stroke: color, strokeWidth: 2 },
        labelStyle: { fill: '#1f2937', fontWeight: 600, fontSize: 11 },
        labelBgStyle: { fill: '#ffffff', fillOpacity: 0.9 },
        markerEnd: { type: MarkerType.ArrowClosed, color },
        markerStart: rel.bidirectional ? { type: MarkerType.ArrowClosed, color } : undefined
      }
    })
  }, [characterGraph.relationships, config.locale])

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)

  useEffect(() => {
    setNodes(initialNodes)
  }, [initialNodes, setNodes])

  useEffect(() => {
    setEdges(initialEdges)
  }, [initialEdges, setEdges])

  const persistPositions = useCallback(
    async (currentNodes: Node[]) => {
      const positions: Record<string, { x: number; y: number }> = { ...characterGraph.positions }
      for (const n of currentNodes) {
        positions[n.id] = { x: Math.round(n.position.x), y: Math.round(n.position.y) }
      }
      await saveCharacterGraph({ ...characterGraph, positions })
    },
    [characterGraph, saveCharacterGraph]
  )

  const handleConnect = useCallback(
    (conn: Connection) => {
      if (!conn.source || !conn.target || conn.source === conn.target) return
      setEditingRel({
        id: `rel-${Date.now()}`,
        sourceId: conn.source,
        targetId: conn.target,
        type: 'ally',
        label: '',
        bidirectional: true,
        notes: ''
      })
    },
    []
  )

  const handleAutoLayout = async () => {
    const count = Math.max(1, characters.length)
    const radius = Math.max(180, count * 42)
    const positions: Record<string, { x: number; y: number }> = {}
    characters.forEach((c, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2
      positions[c.id] = {
        x: Math.round(400 + Math.cos(angle) * radius),
        y: Math.round(300 + Math.sin(angle) * radius)
      }
    })
    await saveCharacterGraph({ ...characterGraph, positions })
  }

  const handleSaveRelation = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingRel) return
    const exists = characterGraph.relationships.some((r) => r.id === editingRel.id)
    const nextRels = exists
      ? characterGraph.relationships.map((r) => (r.id === editingRel.id ? editingRel : r))
      : [...characterGraph.relationships, editingRel]
    await saveCharacterGraph({ ...characterGraph, relationships: nextRels })
    setEditingRel(null)
  }

  const handleDeleteRelation = async (relId: string) => {
    const nextRels = characterGraph.relationships.filter((r) => r.id !== relId)
    await saveCharacterGraph({ ...characterGraph, relationships: nextRels })
    setEditingRel(null)
  }

  const inspectedChar = characters.find((c) => c.id === inspectedCharId) ?? null

  return (
    <div className="flex-1 flex flex-col min-h-0 relative">
      {/* Diagram Toolbar */}
      <div
        className="px-6 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
      >
        <span style={{ color: 'var(--text-secondary)' }}>{t.characters.diagram.tip}</span>
        <div className="flex items-center gap-2">
          <button
            onClick={handleAutoLayout}
            className="px-2.5 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{t.characters.diagram.autoLayout}</span>
          </button>
          {characters.length >= 2 && (
            <button
              onClick={() =>
                setEditingRel({
                  id: `rel-${Date.now()}`,
                  sourceId: characters[0].id,
                  targetId: characters[1].id,
                  type: 'ally',
                  label: '',
                  bidirectional: true,
                  notes: ''
                })
              }
              className="px-2.5 py-1 rounded-lg text-white font-semibold flex items-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.characters.diagram.newRelation}</span>
            </button>
          )}
        </div>
      </div>

      {/* Legend */}
      <div
        className="px-6 py-1.5 border-b flex flex-wrap items-center gap-4 text-[11px]"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        {(Object.keys(RELATION_COLORS) as RelationshipType[]).map((type) => (
          <span key={type} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: RELATION_COLORS[type] }} />
            <span>{t.characters.diagram.types[type]}</span>
          </span>
        ))}
      </div>

      {/* Flow Canvas */}
      <div className="flex-1 relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={handleConnect}
          onNodeClick={(_e, node) => setInspectedCharId(node.id)}
          onNodeDragStop={(_e, _node, allNodes) => persistPositions(allNodes)}
          onEdgeClick={(_e, edge) => {
            const found = characterGraph.relationships.find((r) => r.id === edge.id)
            if (found) setEditingRel(found)
          }}
          fitView
        >
          <Background />
          <Controls />
          <MiniMap />
        </ReactFlow>

        {/* Quick Mini-Biography Drawer when clicking a node */}
        {inspectedChar && (
          <div
            className="absolute top-4 right-4 z-20 w-80 max-h-[82%] overflow-y-auto rounded-2xl border p-4 shadow-xl"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h4 className="font-bold text-sm">{inspectedChar.name}</h4>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {t.characters.roles[inspectedChar.role]}
                  {inspectedChar.alias ? ` · "${inspectedChar.alias}"` : ''}
                </span>
              </div>
              <button onClick={() => setInspectedCharId(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs leading-relaxed whitespace-pre-wrap mb-4" style={{ color: 'var(--text-secondary)' }}>
              {inspectedChar.biography || inspectedChar.personality || t.characters.biographyPlaceholder}
            </div>

            <button
              onClick={() => onOpenProfile(inspectedChar.id)}
              className="w-full py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {t.characters.diagram.viewFullProfile}
            </button>
          </div>
        )}
      </div>

      {/* Relationship Editor Modal */}
      {editingRel && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRelation}
            className="w-full max-w-md rounded-2xl border p-5 shadow-xl space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{t.characters.diagram.newRelation}</h3>
              <button type="button" onClick={() => setEditingRel(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{t.characters.diagram.source}</label>
                <select
                  value={editingRel.sourceId}
                  onChange={(e) => setEditingRel({ ...editingRel, sourceId: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                >
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t.characters.diagram.target}</label>
                <select
                  value={editingRel.targetId}
                  onChange={(e) => setEditingRel({ ...editingRel, targetId: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                >
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">{t.characters.diagram.type}</label>
              <select
                value={editingRel.type}
                onChange={(e) => setEditingRel({ ...editingRel, type: e.target.value as RelationshipType })}
                className="w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              >
                {(Object.keys(RELATION_COLORS) as RelationshipType[]).map((type) => (
                  <option key={type} value={type}>
                    {t.characters.diagram.types[type]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">{t.characters.diagram.label}</label>
              <input
                type="text"
                value={editingRel.label}
                onChange={(e) => setEditingRel({ ...editingRel, label: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              />
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={editingRel.bidirectional}
                onChange={(e) => setEditingRel({ ...editingRel, bidirectional: e.target.checked })}
              />
              <span>{t.characters.diagram.bidirectional}</span>
            </label>

            <div>
              <label className="block text-xs font-medium mb-1">{t.characters.diagram.notes}</label>
              <textarea
                rows={2}
                value={editingRel.notes}
                onChange={(e) => setEditingRel({ ...editingRel, notes: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none resize-none"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {characterGraph.relationships.some((r) => r.id === editingRel.id) ? (
                <button
                  type="button"
                  onClick={() => handleDeleteRelation(editingRel.id)}
                  className="px-3 py-1.5 rounded-lg text-xs text-red-500 border flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.characters.diagram.deleteRelation}</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRel(null)}
                  className="px-3 py-1.5 rounded-lg text-xs border cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {t.common.save}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
