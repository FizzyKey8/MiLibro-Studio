import type {
  AutocompleteCategory,
  AutocompleteSuggestion,
  Chapter,
  Character,
  Locale,
  LocationCard
} from './types'

export interface DictionaryEntry {
  text: string
  norm: string
  category: AutocompleteCategory
  weight: number
}

const COMMON_VOCAB_ES = [
  'mientras', 'entonces', 'después', 'aunque', 'sin embargo', 'finalmente', 'repentinamente',
  'silencio', 'oscuridad', 'amanecer', 'atardecer', 'horizonte', 'recuerdo', 'recuerdos',
  'mirada', 'suspiro', 'susurró', 'preguntó', 'respondió', 'murmuró', 'exclamó', 'pensamiento',
  'sentimiento', 'corazón', 'esperanza', 'misterio', 'secreto', 'historia', 'verdad', 'mentira',
  'camino', 'sendero', 'montaña', 'bosque', 'castillo', 'habitación', 'ventana', 'puerta',
  'escalera', 'sombra', 'sombras', 'destello', 'distancia', 'instante', 'momento', 'tiempo',
  'eternidad', 'promesa', 'traición', 'alianza', 'destino', 'aventura', 'peligro', 'valentía',
  'conocimiento', 'sabiduría', 'tranquilidad', 'incertidumbre', 'melancolía', 'nostalgia'
]

const COMMON_VOCAB_EN = [
  'meanwhile', 'however', 'suddenly', 'eventually', 'although', 'therefore', 'nevertheless',
  'whispered', 'answered', 'murmured', 'exclaimed', 'wondered', 'remembered', 'forgotten',
  'silence', 'darkness', 'shadows', 'horizon', 'sunlight', 'moonlight', 'footsteps',
  'heartbeat', 'breathing', 'memories', 'secret', 'mystery', 'promise', 'betrayal',
  'destiny', 'journey', 'mountain', 'forest', 'corridor', 'window', 'doorway', 'staircase',
  'distance', 'moment', 'instant', 'forever', 'courage', 'strength', 'uncertainty',
  'melancholy', 'nostalgia', 'knowledge', 'wisdom', 'understanding', 'conversation'
]

export function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function extractWordPrefix(textBeforeCursor: string): string {
  const match = textBeforeCursor.match(/([A-Za-zÁÉÍÓÚÑáéíóúñüÜ'-]+)$/)
  return match ? match[1] : ''
}

export function buildLocalDictionary(
  chapters: Chapter[],
  characters: Character[],
  locations: LocationCard[],
  locale: Locale
): DictionaryEntry[] {
  const map = new Map<string, DictionaryEntry>()

  const upsert = (text: string, category: AutocompleteCategory, weight: number) => {
    const clean = text.trim()
    if (clean.length < 2) return
    const norm = normalizeText(clean)
    if (!norm) return
    const existing = map.get(norm)
    if (!existing || weight > existing.weight) {
      map.set(norm, { text: clean, norm, category, weight })
    }
  }

  // 1. Characters (highest priority)
  for (const ch of characters) {
    if (ch.name.trim()) {
      upsert(ch.name, 'character', 1000)
      const parts = ch.name.trim().split(/\s+/)
      if (parts.length > 1) {
        for (const part of parts) {
          if (part.length >= 3) upsert(part, 'character', 950)
        }
      }
    }
    if (ch.alias.trim()) {
      upsert(ch.alias, 'character', 920)
    }
  }

  // 2. Locations
  for (const loc of locations) {
    if (loc.name.trim()) {
      upsert(loc.name, 'location', 800)
    }
  }

  // 3. Manuscript vocabulary (4+ chars ranked by frequency)
  const freq = new Map<string, { display: string; count: number }>()
  for (const ch of chapters) {
    const plain = (ch.contentHtml || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z0-9#]+;/gi, ' ')
    const words = plain.match(/[A-Za-zÁÉÍÓÚÑáéíóúñüÜ]{4,}/g) ?? []
    for (const w of words) {
      const norm = normalizeText(w)
      const prev = freq.get(norm)
      if (!prev) {
        freq.set(norm, { display: w, count: 1 })
      } else {
        prev.count += 1
        // Prefer lowercase display if seen in lowercase
        if (w === w.toLowerCase() && prev.display !== prev.display.toLowerCase()) {
          prev.display = w
        }
      }
    }
  }

  for (const [norm, info] of freq.entries()) {
    if (info.count >= 2 || info.display.length >= 6) {
      const weight = Math.min(600, 200 + info.count * 15)
      if (!map.has(norm)) {
        map.set(norm, { text: info.display, norm, category: 'manuscript', weight })
      }
    }
  }

  // 4. General literary vocab (strictly matching active locale)
  const vocabList = locale === 'en' ? COMMON_VOCAB_EN : COMMON_VOCAB_ES
  for (const word of vocabList) {
    upsert(word, 'vocab', 100)
  }

  return Array.from(map.values())
}

export function getLocalSuggestions(
  prefix: string,
  dictionary: DictionaryEntry[],
  limit = 6
): AutocompleteSuggestion[] {
  if (!prefix || prefix.length < 2) return []
  const normPrefix = normalizeText(prefix)
  if (normPrefix.length < 2) return []

  const matches: Array<DictionaryEntry & { suggestion: AutocompleteSuggestion }> = []

  for (const entry of dictionary) {
    if (!entry.norm.startsWith(normPrefix)) continue
    if (entry.norm === normPrefix) continue

    // Compute suffix preserving user's prefix length
    const suffix = entry.text.slice(prefix.length)
    if (!suffix) continue

    matches.push({
      ...entry,
      suggestion: {
        text: entry.text,
        suffix,
        category: entry.category
      }
    })
  }

  matches.sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight
    return a.text.length - b.text.length
  })

  return matches.slice(0, limit).map((m) => m.suggestion)
}
