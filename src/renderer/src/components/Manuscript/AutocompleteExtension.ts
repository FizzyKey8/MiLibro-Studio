import { Extension, type Editor } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export interface GhostState {
  text: string
  pos: number
}

export const ghostPluginKey = new PluginKey<GhostState>('milibroGhostAutocomplete')

export function setGhostSuggestion(editor: Editor, text: string, pos: number): void {
  const tr = editor.state.tr.setMeta(ghostPluginKey, { text, pos })
  editor.view.dispatch(tr)
}

export function clearGhostSuggestion(editor: Editor): void {
  const current = ghostPluginKey.getState(editor.state)
  if (!current?.text) return
  const tr = editor.state.tr.setMeta(ghostPluginKey, { text: '', pos: 0 })
  editor.view.dispatch(tr)
}

export function acceptGhostSuggestion(editor: Editor): boolean {
  const current = ghostPluginKey.getState(editor.state)
  if (!current?.text) return false
  const { text, pos } = current
  const tr = editor.state.tr
    .insertText(text, pos)
    .setMeta(ghostPluginKey, { text: '', pos: 0 })
  editor.view.dispatch(tr)
  return true
}

export const AutocompleteExtension = Extension.create({
  name: 'milibroAutocomplete',

  addProseMirrorPlugins() {
    return [
      new Plugin<GhostState>({
        key: ghostPluginKey,
        state: {
          init: () => ({ text: '', pos: 0 }),
          apply(tr, prev) {
            const meta = tr.getMeta(ghostPluginKey) as GhostState | undefined
            if (meta !== undefined) {
              return meta
            }
            if (tr.docChanged || tr.selectionSet) {
              return { text: '', pos: 0 }
            }
            return prev
          }
        },
        props: {
          decorations(state) {
            const ghost = ghostPluginKey.getState(state)
            if (!ghost?.text || !state.selection.empty) return DecorationSet.empty
            if (state.selection.from !== ghost.pos) return DecorationSet.empty

            const widget = Decoration.widget(
              ghost.pos,
              () => {
                const span = document.createElement('span')
                span.className = 'milibro-ghost-text'
                span.setAttribute('data-ghost', 'true')
                span.textContent = ghost.text
                return span
              },
              { side: 1 }
            )
            return DecorationSet.create(state.doc, [widget])
          }
        }
      })
    ]
  },

  addKeyboardShortcuts() {
    return {
      Tab: () => acceptGhostSuggestion(this.editor),
      Escape: () => {
        const current = ghostPluginKey.getState(this.editor.state)
        if (!current?.text) return false
        clearGhostSuggestion(this.editor)
        return true
      }
    }
  }
})
