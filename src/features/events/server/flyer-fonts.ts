/** The flyer's fonts, bundled into the server build (Vite `?inline` gives a data URL). */
import display from '../../../assets/pdf-fonts/display-800.ttf?inline'
import text from '../../../assets/pdf-fonts/text-400.ttf?inline'
import bold from '../../../assets/pdf-fonts/text-700.ttf?inline'

import type { FlyerFonts } from '@features/events/server/flyer'

const bytes = (dataUrl: string): Buffer => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')

export const flyerFonts: FlyerFonts = { display: bytes(display), text: bytes(text), bold: bytes(bold) }
