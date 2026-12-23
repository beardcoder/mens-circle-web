const hexToRgb = (hex: string): [number, number, number] => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
]

export const mix = (a: string, b: string, share: number): string => {
  const other = hexToRgb(b)

  return `#${hexToRgb(a)
    .map((c, i) =>
      Math.round((c * share + other[i]! * (100 - share)) / 100)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

const luminance = (hex: string): number => {
  const [r, g, b] = hexToRgb(hex).map((value) => {
    const c = value / 255

    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)

  return (hi + 0.05) / (lo + 0.05)
}
