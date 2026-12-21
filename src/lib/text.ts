/**
 * The plain text the host types (an event's description, a message to the
 * participants) as blocks: blank lines part paragraphs, lines that start with "- "
 * form a list, a single line break stays one. The event page (EventStory) and the
 * message mail render the blocks.
 */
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
