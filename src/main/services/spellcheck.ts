import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import nspell from 'nspell'
import type { Locale } from '@shared/types'

type NSpellInstance = ReturnType<typeof nspell>

const require = createRequire(import.meta.url)

export class SpellcheckService {
  private instances = new Map<Locale, NSpellInstance>()
  private customWords = new Set<string>()
  private sessionWords = new Set<string>()

  constructor(initialCustomWords: string[] = []) {
    for (const w of initialCustomWords) {
      const clean = w.trim()
      if (clean) {
        this.customWords.add(clean)
        this.customWords.add(clean.toLowerCase())
      }
    }
  }

  private getInstance(locale: Locale): NSpellInstance {
    const existing = this.instances.get(locale)
    if (existing) return existing

    const pkgName = locale === 'en' ? 'dictionary-en' : 'dictionary-es'
    const entryPath = require.resolve(pkgName)
    const dir = path.dirname(entryPath)
    const aff = fs.readFileSync(path.join(dir, 'index.aff'))
    const dic = fs.readFileSync(path.join(dir, 'index.dic'))
    const spell = nspell(aff, dic)

    for (const w of this.customWords) {
      spell.add(w)
    }
    for (const w of this.sessionWords) {
      spell.add(w)
    }

    this.instances.set(locale, spell)
    return spell
  }

  private isIgnored(word: string): boolean {
    if (!word || word.length < 2) return true
    if (/^\d+$/.test(word)) return true
    if (this.customWords.has(word) || this.customWords.has(word.toLowerCase())) return true
    if (this.sessionWords.has(word) || this.sessionWords.has(word.toLowerCase())) return true
    return false
  }

  checkWords(words: string[], locale: Locale): string[] {
    const spell = this.getInstance(locale)
    const misspelled = new Set<string>()

    for (const word of words) {
      if (this.isIgnored(word)) continue
      const lower = word.toLowerCase()
      if (spell.correct(word) || spell.correct(lower)) continue
      misspelled.add(word)
    }

    return Array.from(misspelled)
  }

  suggest(word: string, locale: Locale): string[] {
    const spell = this.getInstance(locale)
    return spell.suggest(word).slice(0, 6)
  }

  addCustomWord(word: string): void {
    const clean = word.trim()
    if (!clean) return
    this.customWords.add(clean)
    this.customWords.add(clean.toLowerCase())
    for (const spell of this.instances.values()) {
      spell.add(clean)
      spell.add(clean.toLowerCase())
    }
  }

  addSessionWords(words: string[]): void {
    for (const raw of words) {
      const tokens = raw
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
      for (const token of tokens) {
        this.sessionWords.add(token)
        this.sessionWords.add(token.toLowerCase())
        for (const spell of this.instances.values()) {
          spell.add(token)
        }
      }
    }
  }
}
