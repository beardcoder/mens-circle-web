/**
 * The brand's primitive colours, for code that cannot read CSS: the mails built here,
 * the listmonk templates (copied by hand) and the logo files. `src/styles/theme.css`
 * holds the same values as `--p-*`; `tests/brand.test.ts` fails when either drifts.
 * The mails cannot mix colours, so the tones they use are written out in `MAIL`,
 * held equal to the theme's roles by the same test.
 */
export const BRAND = {
  paper: '#efece6',
  ink: '#1a1d1c',
  char: '#0b0d0c',
  moss: '#3b4a3a',
  accent: '#e2491b',
} as const

/** The theme's mixed tones the mails use, by role (light values; `onInk` on the dark masthead and footer). */
export const MAIL = {
  muted: '#565755',
  mutedOnInk: '#abaaa5',
  link: '#9e3a1b',
  linkOnInk: '#e78768',
  line: '#c9c7c2',
  lineStrong: '#abaaa5',
  lineOnInk: '#3c3e3c',
} as const
