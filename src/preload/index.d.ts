import type { MiLibroApi } from '@shared/types'

declare global {
  interface Window {
    milibro: MiLibroApi
  }
}
