import type {
  Chapter,
  Character,
  CharacterGraphData,
  CharacterRole,
  Locale,
  ManuscriptAnalysisResult,
  RelationshipType,
  SuggestedCharacter,
  SuggestedRelationship
} from './types'

const STOPWORDS = new Set(
  [
    // Spanish common words, articles, pronouns, prepositions, adverbs
    'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'a', 'en', 'con', 'sin',
    'por', 'para', 'sobre', 'entre', 'hasta', 'desde', 'hacia', 'según', 'segun', 'durante', 'mediante',
    'y', 'o', 'u', 'e', 'ni', 'pero', 'sino', 'aunque', 'porque', 'pues', 'como', 'cuando', 'donde',
    'mientras', 'que', 'quien', 'quienes', 'cual', 'cuales', 'cuyo', 'cuya', 'todo', 'toda', 'todos',
    'todas', 'nada', 'nadie', 'algo', 'alguien', 'alguno', 'alguna', 'algunos', 'algunas', 'ninguno',
    'ninguna', 'otro', 'otra', 'otros', 'otras', 'mismo', 'misma', 'mismos', 'mismas', 'tan', 'tanto',
    'muy', 'más', 'mas', 'menos', 'también', 'tambien', 'tampoco', 'nunca', 'jamás', 'jamas', 'siempre',
    'ahora', 'antes', 'después', 'despues', 'luego', 'entonces', 'aquí', 'aqui', 'allí', 'alli', 'ahí',
    'allá', 'alla', 'acá', 'aca', 'hoy', 'ayer', 'mañana', 'manana', 'noche', 'día', 'dia', 'tarde',
    'sí', 'si', 'no', 'ya', 'aún', 'aun', 'solo', 'sólo', 'tal', 'vez', 'quizá', 'quiza', 'quizás',
    'este', 'esta', 'estos', 'estas', 'ese', 'esa', 'esos', 'esas', 'aquel', 'aquella', 'aquellos',
    'aquellas', 'esto', 'eso', 'aquello', 'yo', 'tú', 'tu', 'él', 'ella', 'nosotros', 'nosotras',
    'vosotros', 'vosotras', 'ellos', 'ellas', 'usted', 'ustedes', 'mi', 'mis', 'tus', 'su', 'sus',
    'nuestro', 'nuestra', 'vuestro', 'vuestra', 'me', 'te', 'se', 'nos', 'os', 'le', 'les', 'lo',
    'era', 'fue', 'fueron', 'ser', 'estar', 'está', 'esta', 'estaba', 'estaban', 'había', 'habia',
    'hay', 'tiene', 'tenía', 'tenia', 'dijo', 'dice', 'preguntó', 'pregunto', 'respondió', 'respondio',
    'miró', 'miro', 'pensó', 'penso', 'sabía', 'sabia', 'podía', 'podia', 'quería', 'queria', 'hizo',
    'hacía', 'hacia', 'fue', 'iba', 'iban', 'ver', 'vez', 'cosa', 'cosas', 'tiempo', 'mundo', 'vida',
    'casa', 'ciudad', 'puerta', 'manos', 'ojos', 'voz', 'cabeza', 'corazón', 'corazon', 'frente',
    'bueno', 'buena', 'malo', 'mala', 'grande', 'pequeño', 'pequeno', 'nuevo', 'nueva', 'viejo', 'vieja',
    'primer', 'primero', 'primera', 'segundo', 'segunda', 'último', 'ultimo', 'última', 'ultima',
    'además', 'ademas', 'embargo', 'finalmente', 'pronto', 'casi', 'bien', 'mal', 'así', 'asi',
    'hablaba', 'caminaba', 'entraba', 'salía', 'salia', 'volvió', 'volvio', 'llegó', 'llego', 'salió',
    'quedó', 'quedo', 'parecía', 'parecia', 'sentía', 'sentia', 'sintió', 'sintio', 'comenzó', 'comenzo',
    'empezó', 'empezo', 'siguió', 'siguio', 'abrió', 'abrio', 'cerró', 'cerro', 'tomó', 'tomo', 'dejó',
    'dejo', 'pasó', 'paso', 'habló', 'hablo', 'gritó', 'grito', 'susurró', 'susurro', 'murmuró', 'murmuro',
    'sonrió', 'sonrio', 'rió', 'rio', 'lloró', 'lloro', 'exclamó', 'exclamo', 'contestó', 'contesto',
    'añadió', 'anadio', 'explicó', 'explico', 'recordó', 'recordo', 'olvidó', 'olvido', 'encontró',
    'encontro', 'buscó', 'busco', 'escuchó', 'escucho', 'oyó', 'oyo', 'vio', 'supo', 'pudo', 'quiso',
    'debía', 'debia', 'necesitaba', 'trataba', 'intentó', 'intento', 'decidió', 'decidio',
    // Days & months ES
    'lunes', 'martes', 'miércoles', 'miercoles', 'jueves', 'viernes', 'sábado', 'sabado', 'domingo',
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
    'noviembre', 'diciembre',
    // Editorial words ES/EN
    'capítulo', 'capitulo', 'chapter', 'parte', 'part', 'prólogo', 'prologo', 'prologue',
    'epílogo', 'epilogo', 'epilogue', 'acto', 'act', 'escena', 'scene', 'libro', 'book',
    'índice', 'indice', 'contenido', 'contents', 'introducción', 'introduccion', 'introduction',
    'conclusión', 'conclusion', 'fin', 'end', 'dios', 'god', 'sol', 'luna', 'tierra', 'norte',
    'sur', 'este', 'oeste', 'north', 'south', 'east', 'west',
    // English common words
    'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'where', 'while', 'because',
    'although', 'though', 'unless', 'until', 'since', 'after', 'before', 'during', 'through',
    'into', 'onto', 'upon', 'from', 'with', 'without', 'about', 'against', 'between', 'among',
    'under', 'over', 'above', 'below', 'near', 'away', 'back', 'down', 'up', 'out', 'off',
    'he', 'she', 'it', 'they', 'we', 'you', 'i', 'him', 'her', 'them', 'us', 'me', 'his', 'its',
    'their', 'our', 'your', 'my', 'this', 'that', 'these', 'those', 'who', 'whom', 'whose', 'which',
    'what', 'there', 'here', 'now', 'soon', 'still', 'just', 'only', 'even', 'also', 'very',
    'much', 'many', 'more', 'most', 'less', 'some', 'any', 'all', 'both', 'each', 'every', 'other',
    'another', 'such', 'same', 'no', 'not', 'yes', 'never', 'always', 'often', 'sometimes',
    'maybe', 'perhaps', 'however', 'suddenly', 'finally', 'slowly', 'quickly', 'quietly',
    'was', 'were', 'is', 'are', 'be', 'been', 'being', 'had', 'has', 'have', 'did', 'does', 'do',
    'will', 'would', 'could', 'should', 'might', 'must', 'can', 'said', 'asked', 'replied',
    'whispered', 'shouted', 'smiled', 'looked', 'turned', 'walked', 'thought', 'knew', 'felt',
    'saw', 'heard', 'came', 'went', 'made', 'took', 'left', 'called', 'told', 'found',
    'once', 'one', 'two', 'three', 'four', 'five', 'first', 'second', 'third', 'last', 'next',
    'good', 'bad', 'great', 'little', 'big', 'small', 'old', 'new', 'young', 'dark', 'light',
    'night', 'day', 'morning', 'evening', 'time', 'world', 'life', 'house', 'door', 'room',
    'something', 'nothing', 'everything', 'someone', 'anyone', 'everyone', 'nobody',
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
    'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september',
    'october', 'november', 'december'
  ].map((w) => w.toLowerCase())
)

const TITLE_PREFIXES = new Set([
  'sr', 'sra', 'srta', 'dr', 'dra', 'don', 'doña', 'dona', 'prof', 'mr', 'mrs', 'ms', 'lord',
  'lady', 'sir', 'king', 'queen', 'prince', 'princess', 'rey', 'reina', 'príncipe', 'principe',
  'princesa', 'capitán', 'capitan', 'captain', 'general', 'padre', 'father', 'madre', 'mother',
  'hermano', 'hermana', 'tío', 'tio', 'tía', 'tia'
])

const DIALOGUE_VERBS_REGEX =
  /\b(dijo|dice|preguntó|pregunto|respondió|respondio|contestó|contesto|susurró|susurro|gritó|grito|murmuró|murmuro|exclamó|exclamo|añadió|anadio|interrumpió|interrumpio|replicó|replico|asintió|asintio|negó|nego|said|asked|replied|answered|whispered|shouted|murmured|exclaimed|added|interrupted|nodded|laughed|cried)\b/i

interface RelationRule {
  type: RelationshipType
  keywords: Array<{ word: string; labelEs: string; labelEn: string }>
}

const RELATION_RULES: RelationRule[] = [
  {
    type: 'family',
    keywords: [
      { word: 'hermana', labelEs: 'hermana', labelEn: 'sister' },
      { word: 'hermano', labelEs: 'hermano', labelEn: 'brother' },
      { word: 'hermanos', labelEs: 'hermanos', labelEn: 'siblings' },
      { word: 'madre', labelEs: 'madre', labelEn: 'mother' },
      { word: 'mamá', labelEs: 'madre', labelEn: 'mother' },
      { word: 'mama', labelEs: 'madre', labelEn: 'mother' },
      { word: 'padre', labelEs: 'padre', labelEn: 'father' },
      { word: 'papá', labelEs: 'padre', labelEn: 'father' },
      { word: 'papa', labelEs: 'padre', labelEn: 'father' },
      { word: 'hija', labelEs: 'hija', labelEn: 'daughter' },
      { word: 'hijo', labelEs: 'hijo', labelEn: 'son' },
      { word: 'esposa', labelEs: 'esposa', labelEn: 'wife' },
      { word: 'esposo', labelEs: 'esposo', labelEn: 'husband' },
      { word: 'marido', labelEs: 'esposo', labelEn: 'husband' },
      { word: 'prima', labelEs: 'prima', labelEn: 'cousin' },
      { word: 'primo', labelEs: 'primo', labelEn: 'cousin' },
      { word: 'tía', labelEs: 'tía', labelEn: 'aunt' },
      { word: 'tío', labelEs: 'tío', labelEn: 'uncle' },
      { word: 'abuela', labelEs: 'abuela', labelEn: 'grandmother' },
      { word: 'abuelo', labelEs: 'abuelo', labelEn: 'grandfather' },
      { word: 'brother', labelEs: 'hermano', labelEn: 'brother' },
      { word: 'sister', labelEs: 'hermana', labelEn: 'sister' },
      { word: 'mother', labelEs: 'madre', labelEn: 'mother' },
      { word: 'father', labelEs: 'padre', labelEn: 'father' },
      { word: 'daughter', labelEs: 'hija', labelEn: 'daughter' },
      { word: 'son', labelEs: 'hijo', labelEn: 'son' },
      { word: 'wife', labelEs: 'esposa', labelEn: 'wife' },
      { word: 'husband', labelEs: 'esposo', labelEn: 'husband' },
      { word: 'cousin', labelEs: 'primo/a', labelEn: 'cousin' },
      { word: 'aunt', labelEs: 'tía', labelEn: 'aunt' },
      { word: 'uncle', labelEs: 'tío', labelEn: 'uncle' },
      { word: 'grandmother', labelEs: 'abuela', labelEn: 'grandmother' },
      { word: 'grandfather', labelEs: 'abuelo', labelEn: 'grandfather' }
    ]
  },
  {
    type: 'romance',
    keywords: [
      { word: 'enamorado', labelEs: 'romance', labelEn: 'romance' },
      { word: 'enamorada', labelEs: 'romance', labelEn: 'romance' },
      { word: 'besó', labelEs: 'romance', labelEn: 'romance' },
      { word: 'beso', labelEs: 'romance', labelEn: 'romance' },
      { word: 'amaba', labelEs: 'amor', labelEn: 'love' },
      { word: 'novia', labelEs: 'pareja', labelEn: 'partner' },
      { word: 'novio', labelEs: 'pareja', labelEn: 'partner' },
      { word: 'amante', labelEs: 'amante', labelEn: 'lover' },
      { word: 'pareja', labelEs: 'pareja', labelEn: 'partner' },
      { word: 'loved', labelEs: 'amor', labelEn: 'love' },
      { word: 'loves', labelEs: 'amor', labelEn: 'love' },
      { word: 'kissed', labelEs: 'romance', labelEn: 'romance' },
      { word: 'girlfriend', labelEs: 'pareja', labelEn: 'girlfriend' },
      { word: 'boyfriend', labelEs: 'pareja', labelEn: 'boyfriend' },
      { word: 'lover', labelEs: 'amante', labelEn: 'lover' }
    ]
  },
  {
    type: 'rival',
    keywords: [
      { word: 'traicionó', labelEs: 'traición', labelEn: 'betrayal' },
      { word: 'traición', labelEs: 'traición', labelEn: 'betrayal' },
      { word: 'enemigo', labelEs: 'enemigo', labelEn: 'enemy' },
      { word: 'enemiga', labelEs: 'enemiga', labelEn: 'enemy' },
      { word: 'rival', labelEs: 'rival', labelEn: 'rival' },
      { word: 'odiaba', labelEs: 'rivalidad', labelEn: 'rivalry' },
      { word: 'odia', labelEs: 'rivalidad', labelEn: 'rivalry' },
      { word: 'atacó', labelEs: 'enfrentamiento', labelEn: 'conflict' },
      { word: 'luchó', labelEs: 'enfrentamiento', labelEn: 'conflict' },
      { word: 'enfrentó', labelEs: 'enfrentamiento', labelEn: 'conflict' },
      { word: 'betrayed', labelEs: 'traición', labelEn: 'betrayal' },
      { word: 'enemy', labelEs: 'enemigo', labelEn: 'enemy' },
      { word: 'hated', labelEs: 'rivalidad', labelEn: 'rivalry' },
      { word: 'hates', labelEs: 'rivalidad', labelEn: 'rivalry' },
      { word: 'fought', labelEs: 'enfrentamiento', labelEn: 'conflict' },
      { word: 'attacked', labelEs: 'enfrentamiento', labelEn: 'conflict' }
    ]
  },
  {
    type: 'mentor',
    keywords: [
      { word: 'mentor', labelEs: 'mentor', labelEn: 'mentor' },
      { word: 'mentora', labelEs: 'mentora', labelEn: 'mentor' },
      { word: 'maestro', labelEs: 'maestro', labelEn: 'master' },
      { word: 'maestra', labelEs: 'maestra', labelEn: 'master' },
      { word: 'aprendiz', labelEs: 'aprendiz', labelEn: 'apprentice' },
      { word: 'discípulo', labelEs: 'discípulo', labelEn: 'disciple' },
      { word: 'discípula', labelEs: 'discípula', labelEn: 'disciple' },
      { word: 'enseñó', labelEs: 'mentor', labelEn: 'mentor' },
      { word: 'entrenó', labelEs: 'mentor', labelEn: 'mentor' },
      { word: 'master', labelEs: 'maestro', labelEn: 'master' },
      { word: 'apprentice', labelEs: 'aprendiz', labelEn: 'apprentice' },
      { word: 'taught', labelEs: 'mentor', labelEn: 'mentor' },
      { word: 'trained', labelEs: 'mentor', labelEn: 'mentor' }
    ]
  },
  {
    type: 'ally',
    keywords: [
      { word: 'amigo', labelEs: 'amigo', labelEn: 'friend' },
      { word: 'amiga', labelEs: 'amiga', labelEn: 'friend' },
      { word: 'aliado', labelEs: 'aliado', labelEn: 'ally' },
      { word: 'aliada', labelEs: 'aliada', labelEn: 'ally' },
      { word: 'compañero', labelEs: 'compañero', labelEn: 'companion' },
      { word: 'compañera', labelEs: 'compañera', labelEn: 'companion' },
      { word: 'ayudó', labelEs: 'aliado', labelEn: 'ally' },
      { word: 'salvó', labelEs: 'aliado', labelEn: 'ally' },
      { word: 'confía', labelEs: 'confianza', labelEn: 'trust' },
      { word: 'friend', labelEs: 'amigo/a', labelEn: 'friend' },
      { word: 'ally', labelEs: 'aliado/a', labelEn: 'ally' },
      { word: 'companion', labelEs: 'compañero/a', labelEn: 'companion' },
      { word: 'helped', labelEs: 'aliado', labelEn: 'ally' },
      { word: 'saved', labelEs: 'aliado', labelEn: 'ally' },
      { word: 'trusts', labelEs: 'confianza', labelEn: 'trust' }
    ]
  }
]

function normalizeKey(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function htmlToParagraphs(html: string): string[] {
  const withBreaks = html
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
  return withBreaks
    .split(/\n+/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

function splitSentences(paragraph: string): string[] {
  return paragraph
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

interface CandidateStat {
  displayName: string
  count: number
  midSentenceCount: number
  dialogueCueCount: number
  titleCueCount: number
  chapterMap: Map<string, string>
  sampleContext: string
}

const NAME_SEQUENCE_REGEX = /\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}){0,1})\b/g

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function analyzeManuscript(
  chapters: Chapter[],
  existingCharacters: Character[],
  existingGraph: CharacterGraphData,
  ignoredNames: string[] = [],
  locale: Locale = 'es'
): ManuscriptAnalysisResult {
  const ignoredSet = new Set(ignoredNames.map(normalizeKey))
  const existingNameMap = new Map<string, Character>()
  for (const ch of existingCharacters) {
    if (ch.name.trim()) existingNameMap.set(normalizeKey(ch.name), ch)
    if (ch.alias.trim()) existingNameMap.set(normalizeKey(ch.alias), ch)
  }

  const candidates = new Map<string, CandidateStat>()
  const parsedChapters: Array<{ id: string; title: string; paragraphs: string[]; sentences: string[] }> = []

  for (const ch of chapters) {
    const paragraphs = htmlToParagraphs(ch.contentHtml || '')
    const sentences: string[] = []
    for (const para of paragraphs) {
      const paraSentences = splitSentences(para)
      sentences.push(...paraSentences)
      for (const sentence of paraSentences) {
        const hasDialogueCue = DIALOGUE_VERBS_REGEX.test(sentence)
        let match: RegExpExecArray | null
        NAME_SEQUENCE_REGEX.lastIndex = 0
        while ((match = NAME_SEQUENCE_REGEX.exec(sentence)) !== null) {
          const rawCandidate = match[1].trim()
          const words = rawCandidate.split(/\s+/)
          const filteredWords = words.filter((w) => !STOPWORDS.has(w.toLowerCase()) && !STOPWORDS.has(normalizeKey(w)))
          if (filteredWords.length === 0) continue

          const cleanName = filteredWords.join(' ')
          const key = normalizeKey(cleanName)
          if (key.length < 3) continue
          if (STOPWORDS.has(key) || TITLE_PREFIXES.has(key)) continue

          const beforeText = sentence.slice(0, match.index).trim()
          const prevWordMatch = beforeText.match(/([A-Za-zÁÉÍÓÚÑáéíóúñ]+)\.?$/)
          const prevWord = prevWordMatch ? normalizeKey(prevWordMatch[1]) : ''
          const hasTitleCue = TITLE_PREFIXES.has(prevWord)
          const isSentenceStart = match.index === 0 || /^[—\-«"“¡¿]+$/.test(beforeText)

          let stat = candidates.get(key)
          if (!stat) {
            stat = {
              displayName: cleanName,
              count: 0,
              midSentenceCount: 0,
              dialogueCueCount: 0,
              titleCueCount: 0,
              chapterMap: new Map(),
              sampleContext: sentence.slice(0, 200)
            }
            candidates.set(key, stat)
          }
          stat.count += 1
          if (!isSentenceStart) stat.midSentenceCount += 1
          if (hasDialogueCue) stat.dialogueCueCount += 1
          if (hasTitleCue) stat.titleCueCount += 1
          stat.chapterMap.set(ch.id, ch.title)
        }
      }
    }
    parsedChapters.push({ id: ch.id, title: ch.title, paragraphs, sentences })
  }

  // Merge single-word names into compound names when a single compound name starts with that word
  const compoundKeys = Array.from(candidates.keys()).filter((k) => k.includes(' '))
  for (const singleKey of Array.from(candidates.keys())) {
    if (singleKey.includes(' ')) continue
    const matchingCompounds = compoundKeys.filter((ck) => ck.startsWith(`${singleKey} `))
    if (matchingCompounds.length === 1) {
      const target = candidates.get(matchingCompounds[0])!
      const single = candidates.get(singleKey)!
      target.count += single.count
      target.midSentenceCount += single.midSentenceCount
      target.dialogueCueCount += single.dialogueCueCount
      target.titleCueCount += single.titleCueCount
      for (const [cid, ctitle] of single.chapterMap) {
        target.chapterMap.set(cid, ctitle)
      }
      candidates.delete(singleKey)
    }
  }

  // Filter out existing characters, ignored names, and likely false positives
  const validCandidates: CandidateStat[] = []
  for (const [key, stat] of candidates.entries()) {
    if (ignoredSet.has(key)) continue
    if (existingNameMap.has(key)) continue
    // Also skip if first word matches an existing character name
    const isPartOfExisting = Array.from(existingNameMap.keys()).some(
      (ek) => ek === key || (stat.displayName.split(' ').length === 1 && ek.startsWith(`${key} `))
    )
    if (isPartOfExisting) continue

    const isConfident =
      stat.midSentenceCount >= 1 ||
      stat.count >= 2 ||
      stat.titleCueCount >= 1 ||
      stat.dialogueCueCount >= 1

    if (!isConfident) continue
    validCandidates.push(stat)
  }

  validCandidates.sort((a, b) => b.count - a.count)
  const maxCount = Math.max(1, validCandidates[0]?.count ?? 1, ...existingCharacters.map(() => 0))

  const suggestedCharacters: SuggestedCharacter[] = validCandidates.slice(0, 30).map((stat) => {
    const ratio = stat.count / maxCount
    let suggestedRole: CharacterRole = 'minor'
    if (stat.count >= 5 && ratio >= 0.7) suggestedRole = 'protagonist'
    else if (stat.count >= 3 || ratio >= 0.35) suggestedRole = 'supporting'

    return {
      name: stat.displayName,
      count: stat.count,
      chapters: Array.from(stat.chapterMap.entries()).map(([id, title]) => ({ id, title })),
      suggestedRole,
      sampleContext: stat.sampleContext,
      score: stat.count * 2 + stat.midSentenceCount * 3 + stat.dialogueCueCount * 2 + stat.titleCueCount * 4
    }
  })

  // Relationship detection across existing + suggested characters
  interface EntityRef {
    name: string
    norm: string
    id?: string
    regex: RegExp
  }

  const entities: EntityRef[] = []
  const seenNorm = new Set<string>()
  for (const ch of existingCharacters) {
    const norm = normalizeKey(ch.name)
    if (!norm || seenNorm.has(norm)) continue
    seenNorm.add(norm)
    entities.push({
      name: ch.name,
      norm,
      id: ch.id,
      regex: new RegExp(`\\b${escapeRegex(ch.name)}\\b`, 'i')
    })
  }
  for (const sug of suggestedCharacters) {
    const norm = normalizeKey(sug.name)
    if (!norm || seenNorm.has(norm)) continue
    seenNorm.add(norm)
    entities.push({
      name: sug.name,
      norm,
      regex: new RegExp(`\\b${escapeRegex(sug.name)}\\b`, 'i')
    })
  }

  const existingPairSet = new Set<string>()
  for (const rel of existingGraph.relationships) {
    const src = existingCharacters.find((c) => c.id === rel.sourceId)
    const tgt = existingCharacters.find((c) => c.id === rel.targetId)
    if (src && tgt) {
      const pair = [normalizeKey(src.name), normalizeKey(tgt.name)].sort().join('|')
      existingPairSet.add(pair)
    }
  }

  const pairEvidence = new Map<
    string,
    {
      a: EntityRef
      b: EntityRef
      type: RelationshipType
      label: string
      evidence: string
      occurrences: number
      keywordMatched: boolean
    }
  >()

  const detectRuleInText = (text: string): { type: RelationshipType; label: string } | null => {
    const lower = text.toLowerCase()
    for (const rule of RELATION_RULES) {
      for (const kw of rule.keywords) {
        const kwRegex = new RegExp(`\\b${escapeRegex(kw.word)}\\b`, 'i')
        if (kwRegex.test(lower)) {
          return {
            type: rule.type,
            label: locale === 'en' ? kw.labelEn : kw.labelEs
          }
        }
      }
    }
    return null
  }

  for (const ch of parsedChapters) {
    for (const sentence of ch.sentences) {
      const present = entities.filter((e) => e.regex.test(sentence))
      if (present.length < 2) continue

      const matchedRule = detectRuleInText(sentence)
      for (let i = 0; i < present.length; i++) {
        for (let j = i + 1; j < present.length; j++) {
          const [first, second] =
            present[i].norm < present[j].norm ? [present[i], present[j]] : [present[j], present[i]]
          const pairKey = `${first.norm}|${second.norm}`
          if (existingPairSet.has(pairKey)) continue

          const existing = pairEvidence.get(pairKey)
          if (!existing) {
            pairEvidence.set(pairKey, {
              a: first,
              b: second,
              type: matchedRule?.type ?? 'ally',
              label: matchedRule?.label ?? (locale === 'en' ? 'possible link' : 'posible vínculo'),
              evidence: sentence.slice(0, 220),
              occurrences: 1,
              keywordMatched: Boolean(matchedRule)
            })
          } else {
            existing.occurrences += 1
            if (matchedRule && !existing.keywordMatched) {
              existing.type = matchedRule.type
              existing.label = matchedRule.label
              existing.evidence = sentence.slice(0, 220)
              existing.keywordMatched = true
            }
          }
        }
      }
    }
  }

  const suggestedRelationships: SuggestedRelationship[] = []
  for (const [pairKey, info] of pairEvidence.entries()) {
    if (!info.keywordMatched && info.occurrences < 2) continue
    suggestedRelationships.push({
      key: `${pairKey}|${info.type}`,
      sourceName: info.a.name,
      targetName: info.b.name,
      sourceId: info.a.id,
      targetId: info.b.id,
      type: info.type,
      label: info.label,
      evidence: info.evidence,
      occurrences: info.occurrences
    })
  }

  suggestedRelationships.sort((a, b) => b.occurrences - a.occurrences)

  return {
    suggestedCharacters,
    suggestedRelationships: suggestedRelationships.slice(0, 30)
  }
}
