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
