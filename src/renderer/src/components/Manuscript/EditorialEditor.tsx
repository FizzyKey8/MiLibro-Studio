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
  StickyNote,
  Underline as UnderlineIcon,
  Undo2
} from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { getTranslations } from '../../i18n'
import { SnapshotsDrawer } from './SnapshotsDrawer'
import type { EditorFont } from '@shared/types'

export const EditorialEditor: React.FC = () => {
  const {
    config,
    activeBook,
    chapters,
    activeChapterId,
    focusMode,
    saveChapter,
    setSaveStatus,
    setEditorFont,
    setEditorFontSize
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

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestChapterRef = useRef(activeChapter)
  latestChapterRef.current = activeChapter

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
      Placeholder.configure({ placeholder: t.manuscript.editorPlaceholder })
    ],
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
    }
  })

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
                onClick={() => setShowNotes((v) => !v)}
                className="px-2.5 py-1 rounded-md text-xs border flex items-center gap-1 cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: showNotes ? 'var(--accent-soft)' : 'transparent',
                  color: showNotes ? 'var(--accent)' : 'var(--text-secondary)'
                }}
              >
                <StickyNote className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setShowSnapshots((v) => !v)}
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

            <EditorContent editor={editor} className="milibro-editor" />
          </div>

          {showNotes && (
            <div
              className="max-w-3xl mx-auto mt-4 rounded-xl border p-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
            >
              <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                {t.manuscript.chapterNotes}
              </div>
              <textarea
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value)
                  scheduleMetaSave(title, e.target.value)
                }}
                rows={3}
                placeholder={t.manuscript.chapterNotesPlaceholder}
                className="w-full text-sm bg-transparent outline-none resize-none"
              />
            </div>
          )}
        </div>

        {/* Footer Word Count Bar */}
        <footer
          className="h-8 px-6 border-t flex items-center justify-between text-xs shrink-0"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
        >
          <span>
            {words.toLocaleString()} {t.common.words} · {chars.toLocaleString()} {t.common.characters}
          </span>
          <span>
            ~{readingMins} {t.manuscript.readingTime}
          </span>
        </footer>
      </div>

      {showSnapshots && (
        <SnapshotsDrawer
          chapter={activeChapter}
          onClose={() => setShowSnapshots(false)}
        />
      )}
    </div>
  )
}
