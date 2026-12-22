import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import CharacterCount from '@tiptap/extension-character-count'
import Placeholder from '@tiptap/extension-placeholder'
import Typography from '@tiptap/extension-typography'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Highlighter,
  History,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Sparkles,
  SpellCheck,
  StickyNote,
  Underline as UnderlineIcon,
  Undo2,
  Wand2,
  X
} from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import { SnapshotsDrawer } from './SnapshotsDrawer'
import {
  AutocompleteExtension,
  clearGhostSuggestion,
  setGhostSuggestion
} from './AutocompleteExtension'
import {
  SpellcheckExtension,
  extractDocumentWords,
  setMisspelledWords
} from './SpellcheckExtension'
import { AutocompleteSettingsModal } from './AutocompleteSettingsModal'
import {
  buildLocalDictionary,
  extractWordPrefix,
  getLocalSuggestions
} from '@shared/autocompleteEngine'
import type { AutocompleteSuggestion, EditorFont } from '@shared/types'

export const EditorialEditor: React.FC = () => {
  const {
    config,
    activeBook,
    chapters,
    activeChapterId,
    characters,
    locations,
    focusMode,
    saveChapter,
    setSaveStatus,
    setEditorFont,
    setEditorFontSize,
    setSpellcheckEnabled
  } = useAppStore()
  const t = getTranslations(config.locale)

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === activeChapterId) ?? null,
    [chapters, activeChapterId]
  )

  const [title, setTitle] = useState(activeChapter?.title ?? '')
  const [notes, setNotes] = useState(activeChapter?.notes ?? '')
  const [showSnapshots, setShowSnapshots] = useState(false)
  const [showNotes, setShowNotes] = useState(false)
  const [showAutocompleteModal, setShowAutocompleteModal] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)
  const [popup, setPopup] = useState<{
    items: AutocompleteSuggestion[]
    selectedIndex: number
    top: number
    left: number
    pos: number
  } | null>(null)
  const [spellPopover, setSpellPopover] = useState<{
    word: string
    from: number
    to: number
    suggestions: string[]
    top: number
    left: number
  } | null>(null)

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const spellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestChapterRef = useRef(activeChapter)
  latestChapterRef.current = activeChapter

  const localDictionary = useMemo(
    () => buildLocalDictionary(chapters, characters, locations, config.locale),
    [chapters, characters, locations, config.locale]
  )
  const dictionaryRef = useRef(localDictionary)
  dictionaryRef.current = localDictionary
  const configRef = useRef(config)
  configRef.current = config
  const popupRef = useRef(popup)
  popupRef.current = popup
  const activeBookRef = useRef(activeBook)
  activeBookRef.current = activeBook

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: false,
        underline: false
      }),
      Underline,
      Highlight,
      Typography,
      Image,
      Link.configure({ openOnClick: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      CharacterCount,
      Placeholder.configure({ placeholder: t.manuscript.editorPlaceholder }),
      AutocompleteExtension,
      SpellcheckExtension
    ],
    editorProps: {
      attributes: {
        spellcheck: 'false'
      },
      handleKeyDown: (_view, event) => {
        const currentPopup = popupRef.current
        if (currentPopup && currentPopup.items.length > 0) {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            const nextIdx = (currentPopup.selectedIndex + 1) % currentPopup.items.length
            setPopup({ ...currentPopup, selectedIndex: nextIdx })
            if (editorRef.current) {
              setGhostSuggestion(editorRef.current, currentPopup.items[nextIdx].suffix, currentPopup.pos)
            }
            return true
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault()
            const prevIdx =
              (currentPopup.selectedIndex - 1 + currentPopup.items.length) % currentPopup.items.length
            setPopup({ ...currentPopup, selectedIndex: prevIdx })
            if (editorRef.current) {
              setGhostSuggestion(editorRef.current, currentPopup.items[prevIdx].suffix, currentPopup.pos)
            }
            return true
          }
          if (event.key === 'Enter') {
            event.preventDefault()
            const chosen = currentPopup.items[currentPopup.selectedIndex]
            if (chosen && editorRef.current) {
              editorRef.current.chain().focus().insertContent(chosen.suffix).run()
            }
            setPopup(null)
            return true
          }
          if (event.key === 'Escape') {
            event.preventDefault()
            setPopup(null)
            if (editorRef.current) clearGhostSuggestion(editorRef.current)
            return true
          }
        }
        if ((event.ctrlKey && event.code === 'Space') || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j')) {
          event.preventDefault()
          triggerAiCompletionRef.current()
          return true
        }
        return false
      }
    },
    content: activeChapter?.contentHtml ?? '<p></p>',
    onUpdate: ({ editor: ed }) => {
      const ch = latestChapterRef.current
      if (!ch) return
      setSaveStatus('dirty')
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      const html = ed.getHTML()
      const json = ed.getJSON()
      saveTimerRef.current = setTimeout(() => {
        saveChapter({
          ...ch,
          title: titleRef.current,
          notes: notesRef.current,
          contentHtml: html,
          contentJson: json
        })
      }, 700)

      // Autocomplete evaluation
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current)
      const cfg = configRef.current
      if (cfg.autocompleteEnabled === false || !ed.state.selection.empty) {
        setPopup(null)
        return
      }
      const { from, $from } = ed.state.selection
      const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc')
      const prefix = extractWordPrefix(textBefore)

      if (prefix.length >= 2) {
        const items = getLocalSuggestions(prefix, dictionaryRef.current, 6)
        if (items.length > 0) {
          const coords = ed.view.coordsAtPos(from)
          setPopup({
            items,
            selectedIndex: 0,
            top: coords.bottom + 6,
            left: coords.left,
            pos: from
          })
          setGhostSuggestion(ed, items[0].suffix, from)
          return
        }
      }

      setPopup(null)
      if (
        cfg.aiAutocomplete &&
        cfg.aiAutocomplete.provider !== 'none' &&
        cfg.aiAutocomplete.autoTriggerOnPause &&
        textBefore.trim().length >= 12
      ) {
        aiTimerRef.current = setTimeout(() => {
          triggerAiCompletionRef.current()
        }, 1200)
      }

      // Debounced Hunspell spellcheck
      if (spellTimerRef.current) clearTimeout(spellTimerRef.current)
      spellTimerRef.current = setTimeout(() => {
        runSpellcheckRef.current()
      }, 350)
    }
  })

  const editorRef = useRef(editor)
  editorRef.current = editor

  const runSpellcheck = async () => {
    const ed = editorRef.current
    const cfg = configRef.current
    if (!ed) return
    if (cfg.spellcheckEnabled === false) {
      setMisspelledWords(ed, [])
      return
    }
    const words = extractDocumentWords(ed)
    if (words.length === 0) {
      setMisspelledWords(ed, [])
      return
    }
    const misspelled = await window.milibro.spellcheck.checkWords(words, cfg.locale)
    if (editorRef.current) {
      setMisspelledWords(editorRef.current, misspelled)
    }
  }
  const runSpellcheckRef = useRef(runSpellcheck)
  runSpellcheckRef.current = runSpellcheck

  const triggerAiCompletion = async () => {
    const ed = editorRef.current
    const book = activeBookRef.current
    const cfg = configRef.current
    if (!ed || !book || !cfg.aiAutocomplete || cfg.aiAutocomplete.provider === 'none') return
    if (!ed.state.selection.empty) return

    const { from } = ed.state.selection
    const contextBefore = ed.state.doc.textBetween(Math.max(0, from - 1200), from, '\n')
    if (!contextBefore.trim()) return

    setAiLoading(true)
    setAiError(null)
    try {
      const res = await window.milibro.ai.complete({
        contextBefore,
        bookTitle: book.title,
        language: book.language || cfg.locale
      })
      if (res.error) {
        setAiError(res.error)
      } else if (res.suggestion && editorRef.current && editorRef.current.state.selection.from === from) {
        editorRef.current.commands.focus()
        setGhostSuggestion(editorRef.current, res.suggestion, from)
      }
    } finally {
      setAiLoading(false)
    }
  }
  const triggerAiCompletionRef = useRef(triggerAiCompletion)
  triggerAiCompletionRef.current = triggerAiCompletion

  useEffect(() => {
    if (!editor) return
    runSpellcheck()
  }, [config.spellcheckEnabled, config.locale, activeChapter?.id, characters, locations, editor])

  const titleRef = useRef(title)
  titleRef.current = title
  const notesRef = useRef(notes)
  notesRef.current = notes

  // Sync editor when switching chapters or restoring a snapshot
  useEffect(() => {
    if (!activeChapter || !editor) return
    setTitle(activeChapter.title)
    setNotes(activeChapter.notes || '')
    if (editor.getHTML() !== activeChapter.contentHtml) {
      editor.commands.setContent(activeChapter.contentHtml || '<p></p>', { emitUpdate: false })
    }
  }, [activeChapter?.id, activeChapter?.contentHtml, editor])

  const scheduleMetaSave = (nextTitle: string, nextNotes: string) => {
    const ch = latestChapterRef.current
    if (!ch || !editor) return
    setSaveStatus('dirty')
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      saveChapter({
        ...ch,
        title: nextTitle,
        notes: nextNotes,
        contentHtml: editor.getHTML(),
        contentJson: editor.getJSON()
      })
    }, 600)
  }

  const handleInsertImage = async () => {
    if (!activeBook || !editor) return
    const assetUrl = await window.milibro.chapters.insertImage(activeBook.id)
    if (assetUrl) {
      editor.chain().focus().setImage({ src: assetUrl }).run()
    }
  }

  if (!activeChapter || !editor) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
        {t.common.loading}
      </div>
    )
  }

  const words = editor.storage.characterCount?.words() ?? activeChapter.wordCount
  const chars = editor.storage.characterCount?.characters() ?? 0
  const readingMins = Math.max(1, Math.ceil(words / 220))

  const fontFamilyCss =
    config.editorFont === 'serif'
      ? '"Georgia", "Palatino Linotype", serif'
      : config.editorFont === 'mono'
        ? '"JetBrains Mono", "SF Mono", monospace'
        : '-apple-system, BlinkMacSystemFont, "Inter", sans-serif'

  const toolBtn = (active: boolean, onClick: () => void, icon: React.ReactNode, label: string) => (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className="p-1.5 rounded-md transition cursor-pointer"
      style={{
        backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
        color: active ? 'var(--accent)' : 'var(--text-secondary)'
      }}
    >
      {icon}
    </button>
  )

  return (
    <div className="flex-1 flex min-w-0 h-full relative overflow-hidden">
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Formatting Toolbar */}
        {!focusMode && (
          <div
            className="px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center gap-0.5">
              {toolBtn(editor.isActive('heading', { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run(), <Heading1 className="w-4 h-4" />, 'H1')}
              {toolBtn(editor.isActive('heading', { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), <Heading2 className="w-4 h-4" />, 'H2')}
              <div className="w-px h-4 mx-1" style={{ backgroundColor: 'var(--border)' }} />
              {toolBtn(editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), <Bold className="w-4 h-4" />, 'Bold')}
              {toolBtn(editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), <Italic className="w-4 h-4" />, 'Italic')}
              {toolBtn(editor.isActive('underline'), () => editor.chain().focus().toggleUnderline().run(), <UnderlineIcon className="w-4 h-4" />, 'Underline')}
              {toolBtn(editor.isActive('highlight'), () => editor.chain().focus().toggleHighlight().run(), <Highlighter className="w-4 h-4" />, 'Highlight')}
              <div className="w-px h-4 mx-1" style={{ backgroundColor: 'var(--border)' }} />
              {toolBtn(editor.isActive({ textAlign: 'left' }), () => editor.chain().focus().setTextAlign('left').run(), <AlignLeft className="w-4 h-4" />, 'Left')}
              {toolBtn(editor.isActive({ textAlign: 'center' }), () => editor.chain().focus().setTextAlign('center').run(), <AlignCenter className="w-4 h-4" />, 'Center')}
              {toolBtn(editor.isActive({ textAlign: 'right' }), () => editor.chain().focus().setTextAlign('right').run(), <AlignRight className="w-4 h-4" />, 'Right')}
              {toolBtn(editor.isActive({ textAlign: 'justify' }), () => editor.chain().focus().setTextAlign('justify').run(), <AlignJustify className="w-4 h-4" />, 'Justify')}
              <div className="w-px h-4 mx-1" style={{ backgroundColor: 'var(--border)' }} />
              {toolBtn(editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run(), <List className="w-4 h-4" />, 'List')}
              {toolBtn(editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run(), <ListOrdered className="w-4 h-4" />, 'Ordered List')}
              {toolBtn(editor.isActive('blockquote'), () => editor.chain().focus().toggleBlockquote().run(), <Quote className="w-4 h-4" />, 'Quote')}
              {toolBtn(false, () => editor.chain().focus().setHorizontalRule().run(), <Minus className="w-4 h-4" />, t.manuscript.sceneBreak)}
              {toolBtn(false, handleInsertImage, <ImagePlus className="w-4 h-4" />, t.manuscript.insertImage)}
              <div className="w-px h-4 mx-1" style={{ backgroundColor: 'var(--border)' }} />
              {toolBtn(false, () => editor.chain().focus().undo().run(), <Undo2 className="w-4 h-4" />, 'Undo')}
              {toolBtn(false, () => editor.chain().focus().redo().run(), <Redo2 className="w-4 h-4" />, 'Redo')}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={config.editorFont}
                onChange={(e) => setEditorFont(e.target.value as EditorFont)}
                className="text-xs px-2 py-1 rounded-md border outline-none cursor-pointer"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              >
                <option value="serif">{t.manuscript.fontSerif}</option>
                <option value="sans">{t.manuscript.fontSans}</option>
                <option value="mono">{t.manuscript.fontMono}</option>
              </select>

              <select
                value={config.editorFontSize}
                onChange={(e) => setEditorFontSize(Number(e.target.value))}
                className="text-xs px-2 py-1 rounded-md border outline-none cursor-pointer"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
              >
                {[15, 16, 18, 20, 22].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}px
                  </option>
                ))}
              </select>

              <button
                onClick={() => setSpellcheckEnabled(config.spellcheckEnabled === false)}
                className="px-2 py-1 rounded-md text-xs border flex items-center gap-1 cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: config.spellcheckEnabled !== false ? 'var(--accent-soft)' : 'transparent',
                  color: config.spellcheckEnabled !== false ? 'var(--accent)' : 'var(--text-secondary)'
                }}
                title={t.manuscript.editorTools.spellcheck}
              >
                <SpellCheck className="w-3.5 h-3.5" />
              </button>

              {config.aiAutocomplete && config.aiAutocomplete.provider !== 'none' && (
                <button
                  onClick={() => triggerAiCompletion()}
                  disabled={aiLoading}
                  className="px-2.5 py-1 rounded-md text-xs border flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  style={{
                    borderColor: 'var(--border)',
                    color: 'var(--accent)'
                  }}
                  title={t.manuscript.editorTools.aiComplete}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">
                    {aiLoading ? t.manuscript.editorTools.aiThinking : 'IA'}
                  </span>
                </button>
              )}

              <button
                onClick={() => setShowAutocompleteModal(true)}
                className="px-2 py-1 rounded-md text-xs border flex items-center gap-1 cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: config.autocompleteEnabled !== false ? 'var(--accent-soft)' : 'transparent',
                  color: config.autocompleteEnabled !== false ? 'var(--accent)' : 'var(--text-secondary)'
                }}
                title={t.manuscript.editorTools.autocomplete}
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => {
                  setShowNotes((v) => {
                    const next = !v
                    if (next) setShowSnapshots(false)
                    return next
                  })
                }}
                className="px-2.5 py-1 rounded-md text-xs border flex items-center gap-1 cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: showNotes ? 'var(--accent-soft)' : 'transparent',
                  color: showNotes ? 'var(--accent)' : 'var(--text-secondary)'
                }}
                title={t.manuscript.chapterNotes}
              >
                <StickyNote className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => {
                  setShowSnapshots((v) => {
                    const next = !v
                    if (next) setShowNotes(false)
                    return next
                  })
                }}
                className="px-2.5 py-1 rounded-md text-xs border flex items-center gap-1.5 cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: showSnapshots ? 'var(--accent-soft)' : 'transparent',
                  color: showSnapshots ? 'var(--accent)' : 'var(--text-secondary)'
                }}
              >
                <History className="w-3.5 h-3.5" />
                <span>{t.manuscript.snapshots}</span>
              </button>
            </div>
          </div>
        )}

        {/* Paper Canvas */}
        <div className="flex-1 overflow-y-auto px-6 py-8">
          <div
            className="max-w-3xl mx-auto rounded-2xl border px-10 py-10 shadow-sm"
            style={{
              backgroundColor: 'var(--bg-paper)',
              borderColor: focusMode ? 'transparent' : 'var(--border)',
              fontFamily: fontFamilyCss,
              fontSize: `${config.editorFontSize}px`
            }}
          >
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                scheduleMetaSave(e.target.value, notes)
              }}
              placeholder={t.manuscript.chapterTitlePlaceholder}
              className="w-full text-3xl font-bold bg-transparent outline-none mb-6 pb-3 border-b"
              style={{ borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            />

            <div
              onClick={async (e) => {
                const target = (e.target as HTMLElement)?.closest('.milibro-misspelled') as HTMLElement | null
                if (!target) {
                  setSpellPopover(null)
                  return
                }
                const word = target.getAttribute('data-misspelled')
                const from = Number(target.getAttribute('data-from'))
                const to = Number(target.getAttribute('data-to'))
                if (!word || Number.isNaN(from) || Number.isNaN(to)) return
                const rect = target.getBoundingClientRect()
                const suggestions = await window.milibro.spellcheck.suggest(word, config.locale)
                setSpellPopover({
                  word,
                  from,
                  to,
                  suggestions,
                  top: rect.bottom + 6,
                  left: rect.left
                })
              }}
            >
              <EditorContent editor={editor} className="milibro-editor" />
            </div>
          </div>
        </div>

        {/* Footer Word Count Bar */}
        <footer
          className="h-8 px-6 border-t flex items-center justify-between text-xs shrink-0"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
        >
          <span>
            {words.toLocaleString()} {t.common.words} · {chars.toLocaleString()} {t.common.characters}
          </span>
          {aiError ? (
            <button
              type="button"
              onClick={() => setAiError(null)}
              className="text-red-500 truncate max-w-md cursor-pointer"
              title={aiError}
            >
              IA: {aiError} ✕
            </button>
          ) : (
            <span>
              ~{readingMins} {t.manuscript.readingTime}
            </span>
          )}
        </footer>
      </div>

      {showNotes && (
        <aside
          className="w-80 shrink-0 border-l flex flex-col h-full"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="p-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
            <span className="text-sm font-semibold">{t.manuscript.chapterNotes}</span>
            <button onClick={() => setShowNotes(false)} className="p-1 rounded hover:opacity-75 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 p-3 flex flex-col">
            <textarea
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value)
                scheduleMetaSave(title, e.target.value)
              }}
              placeholder={t.manuscript.chapterNotesPlaceholder}
              className="w-full flex-1 text-sm leading-relaxed bg-transparent outline-none resize-none"
            />
          </div>
        </aside>
      )}

      {showSnapshots && (
        <SnapshotsDrawer
          chapter={activeChapter}
          onClose={() => setShowSnapshots(false)}
        />
      )}

      {showAutocompleteModal && (
        <AutocompleteSettingsModal onClose={() => setShowAutocompleteModal(false)} />
      )}

      {/* Floating Local Autocomplete Popup */}
      {popup && popup.items.length > 0 && (
        <div
          className="fixed z-40 w-64 rounded-xl border shadow-xl overflow-hidden text-xs"
          style={{
            top: Math.min(popup.top, window.innerHeight - 210),
            left: Math.min(popup.left, window.innerWidth - 270),
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border)'
          }}
        >
          <div className="p-1 space-y-0.5">
            {popup.items.map((item, idx) => {
              const active = idx === popup.selectedIndex
              return (
                <button
                  key={`${item.category}-${item.text}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    editor.chain().focus().insertContent(item.suffix).run()
                    setPopup(null)
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--text-primary)'
                  }}
                >
                  <span className="font-medium truncate">{item.text}</span>
                  <span className="text-[10px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                    {t.manuscript.editorTools.categories[item.category]}
                  </span>
                </button>
              )
            })}
          </div>
          <div
            className="px-2.5 py-1 border-t text-[10px]"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
          >
            {t.manuscript.editorTools.tabHint} · ↑↓ · Esc
          </div>
        </div>
      )}

      {/* Floating Spellcheck Correction Popover */}
      {spellPopover && (
        <div
          className="fixed z-50 w-56 rounded-xl border shadow-xl overflow-hidden text-xs"
          style={{
            top: Math.min(spellPopover.top, window.innerHeight - 230),
            left: Math.min(spellPopover.left, window.innerWidth - 240),
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border)'
          }}
        >
          <div
            className="px-3 py-1.5 border-b font-semibold flex items-center justify-between"
            style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
          >
            <span className="truncate">{spellPopover.word}</span>
            <button
              type="button"
              onClick={() => setSpellPopover(null)}
              className="text-[10px] opacity-70 hover:opacity-100 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              ✕
            </button>
          </div>

          <div className="p-1 space-y-0.5 max-h-44 overflow-y-auto">
            {spellPopover.suggestions.length === 0 ? (
              <div className="px-2.5 py-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {config.locale === 'en' ? 'No suggestions' : 'Sin sugerencias'}
              </div>
            ) : (
              spellPopover.suggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    editor
                      .chain()
                      .focus()
                      .insertContentAt({ from: spellPopover.from, to: spellPopover.to }, sug)
                      .run()
                    setSpellPopover(null)
                    setTimeout(() => runSpellcheck(), 50)
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg text-left font-medium hover:opacity-85 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  {sug}
                </button>
              ))
            )}
          </div>

          <div className="p-1 border-t" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onMouseDown={async (e) => {
                e.preventDefault()
                await window.milibro.spellcheck.addWord(spellPopover.word)
                setSpellPopover(null)
                runSpellcheck()
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-[11px] hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              + {config.locale === 'en' ? 'Add to dictionary' : 'Añadir al diccionario'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
