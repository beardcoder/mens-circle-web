/**
 * The plain text the host types (an event's description, a message to the
 * participants) as HTML: blank lines part paragraphs, lines that start with "- "
 * form a list, a single line break stays one. Everything is escaped.
 */
import { escapeHtml } from '@lib/html'

const LIST_ITEM = /^\s*[-–•*]\s+(.+)$/

export const textBlocks = (text: string): Array<{ list: boolean; lines: string[] }> =>
  text
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) =>
      paragraph
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    )
    .filter((lines) => lines.length > 0)
    .map((lines) =>
      lines.every((line) => LIST_ITEM.test(line)) ? { list: true, lines: lines.map((line) => LIST_ITEM.exec(line)![1]) } : { list: false, lines },
    )

export const textToHtml = (text: string): string =>
  textBlocks(text)
    .map((block) =>
      block.list ? `<ul>${block.lines.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>` : `<p>${block.lines.map(escapeHtml).join('<br>')}</p>`,
    )
    .join('')
