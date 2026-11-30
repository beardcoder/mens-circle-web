# Brand outside the site

Logo files and the colours for other tools come from the same sources as the site:
the tokens in `src/styles/theme.css` and the master logo. The design itself is
described in [../design-system.md](../design-system.md). The print templates
(flyers, poster, card, posts) and their render script were removed; the preview
images `public/images/og-*.png` are plain committed files now.

## What lives where

| Path                                     | What                                                                      | How it is made         |
| ---------------------------------------- | ------------------------------------------------------------------------- | ---------------------- |
| `brand/logo/logo.svg`                    | The master icon (the breath hexagon), the only logo file drawn by hand    | by hand                |
| `brand/logo/logo-*.svg`                  | Accent, accent on paper, paper on ink, black, white                       | `bun run brand:logo`   |
| `public/favicon*`, `public/images/logo*` | Favicons, manifest icons, `favicon.ico`, the JSON-LD logo, the mail marks | `bun run brand:logo`   |
| `brand/tokens.json`                      | W3C design tokens (colours with CMYK, type, space, sizes)                 | `bun run brand:export` |
| `brand/tokens.css`                       | The same as plain CSS custom properties                                   | `bun run brand:export` |
| `brand/palette.ase`                      | Adobe swatches (Illustrator, InDesign, Affinity, Procreate)               | `bun run brand:export` |
| `brand/palette.gpl`                      | GIMP and Inkscape palette                                                 | `bun run brand:export` |

Generated files are committed. Never edit them by hand:
`tests/brand-export.test.ts` and `tests/brand-logo.test.ts` fail when they no
longer match their source. After a change to `theme.css` run `bun run brand:export`;
after a change to the master logo run `bun run brand:logo`.

## Print

- The CMYK values in `tokens.json` are computed from sRGB and only a starting
  point. The accent prints duller on uncoated paper; prefer coated paper or agree the
  values with the printer, and ask for a proof.
- Fonts: Big Shoulders Display and Public Sans, both under the SIL Open Font
  License; see `src/assets/fonts/README.md`. Other tools: install them from Google
  Fonts.

## Word mark and icon

- The brand is the word mark: the brand name in Big Shoulders Display 800, in ink
  or paper, never in the ember and never in another face. Nothing stands beside it.
  Smallest size: 20px cap height on screen.
- The icon (favicon, manifest, JSON-LD logo) is the breath hexagon: an ember ring
  with a small solid hexagon in its centre, on ink for tiles. It is an icon, not a
  mark beside the word mark.
- `public/images/logo-mail.png` and `logo-flame.png` stay for mails already sent;
  the current mails show the word mark only.
