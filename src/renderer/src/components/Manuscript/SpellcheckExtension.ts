import { Extension, type Editor } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export const spellcheckPluginKey = new PluginKey<Set<string>>('milibroSpellcheck')

const WORD_REGEX = /[A-Za-zÁÉÍÓÚÑáéíóúñüÜ]+/g

export function extractDocumentWords(editor: Editor): string[] {
  const words = new Set<string>()
  editor.state.doc.descendants((node) => {
    if (!node.isText || !node.text) return
    WORD_REGEX.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = WORD_REGEX.exec(node.text)) !== null) {
      if (match[0].length >= 2) {
        words.add(match[0])
      }
    }
  })
  return Array.from(words)
}

export function setMisspelledWords(editor: Editor, words: string[]): void {
  const set = new Set<string>()
  for (const w of words) {
    set.add(w)
    set.add(w.toLowerCase())
  }
  const tr = editor.state.tr.setMeta(spellcheckPluginKey, set)
  editor.view.dispatch(tr)
}

export const SpellcheckExtension = Extension.create({
  name: 'milibroSpellcheck',

  addProseMirrorPlugins() {
    return [
      new Plugin<Set<string>>({
        key: spellcheckPluginKey,
        state: {
          init: () => new Set<string>(),
          apply(tr, prev) {
            const meta = tr.getMeta(spellcheckPluginKey) as Set<string> | undefined
            if (meta !== undefined) {
              return meta
            }
            return prev
          }
        },
        props: {
          decorations(state) {
            const misspelled = spellcheckPluginKey.getState(state)
            if (!misspelled || misspelled.size === 0) return DecorationSet.empty

            const decorations: Decoration[] = []
            state.doc.descendants((node, pos) => {
              if (!node.isText || !node.text) return
              WORD_REGEX.lastIndex = 0
              let match: RegExpExecArray | null
              while ((match = WORD_REGEX.exec(node.text)) !== null) {
                const word = match[0]
                if (word.length < 2) continue
                if (misspelled.has(word) || misspelled.has(word.toLowerCase())) {
                  const from = pos + match.index
                  const to = from + word.length
                  decorations.push(
                    Decoration.inline(from, to, {
                      class: 'milibro-misspelled',
                      'data-misspelled': word,
                      'data-from': String(from),
                      'data-to': String(to)
                    })
                  )
                }
              }
            })

            return DecorationSet.create(state.doc, decorations)
          }
        }
      })
    ]
  }
})
