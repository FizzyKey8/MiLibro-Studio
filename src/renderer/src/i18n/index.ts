import { es } from './es'
import { en } from './en'
import type { Locale } from '@shared/types'

export const dictionaries = { es, en } as const

export function getTranslations(locale: Locale) {
  return dictionaries[locale] ?? es
}
