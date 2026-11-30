# Design system

## Idea: fire and rock

Men sit in a circle by a fire on a wide, flat evening plain. The place at the front
stays empty: it belongs to the visitor. The site looks like that evening: stone and
basalt as the grounds, the land in moss, one ember accent for the fire. Tall,
heavy, condensed titles stand on wide, open bands; thick rules part things instead
of boxes. Edges are straight: buttons and photographs are cut at one corner,
sections climb over each other along a diagonal. Breath is a visible motif: a
hexagon that widens for four seconds and releases for six, a curve that rises four
parts and falls six.

The direction (set by the owner on 2026-11-30, prototype in the separate
`mens-circle-redesign` project): nature-connected, breathwork, wide, open,
steadfast, strong, with fire and dynamism. Masculine without being aggressive.

Everything that leaves the site (logo files, token exports) is in [docs/brand/README.md](brand/README.md).

## Stance and voice

The page lowers the threshold for a sceptical man before it describes the offer.
It leads with what he does not have to do (talk, have experience, join in, believe,
become a member, know anyone), then shows how an evening runs and the ground rules.

German, "du", short sentences, the host in the first person. Plain, concrete words:
Kreis, Abend, zuhören, reden, atmen, Grundregeln, Platz. Avoid: Reise,
Transformation, Energie, Heilung, Raum halten, Safe Space, Community. No promises
about outcomes; the circle is never therapy or a replacement for it, and says so.
Testimonials stay verbatim; shortened quotes are marked with […]. No dash for
effect, no slogan contrasts, no lists of three for rhythm, no therapy phrases. Say
a thing once per page.

The ground rules spell CHAOS: Vertraulichkeit (Confidentiality), Ehrlichkeit
(Honesty), Akzeptanz (Acceptance), Eigenverantwortung (Ownership), Heilig
(Sacred). The evening's arc: Ankommen, Erste Runde, Zeit für ein Thema,
Abschlussrunde.

## Files

| File                            | Role                                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `src/styles/theme.css`          | Tokens (`@theme`), primitives, variants, surfaces, the cut utilities, base rules.                      |
| `src/styles/global.css`         | Public entry: Tailwind, theme, print, page transitions, the opening, fire and breath, the FAQ, scroll. |
| `src/lib/ui.ts`                 | Class recipes: `button()`, `control()`, `link`, `label`, field and form states, `margin`.              |
| `src/lib/brand/theme-tokens.ts` | Parses `theme.css` into tokens for the token export.                                                   |
| `src/lib/shared/seats.ts`       | How full a circle is (`seatFill`) and its chairs as slots (`seatSlots`).                               |
| `src/lib/shared/fire-scene.ts`  | Geometry of the fire circle drawing.                                                                   |
| `src/components/ui/`            | Components on the recipes (`Section`, `SectionHead`, `Button`, `Field`, `Accordion` …).                |
| `src/components/brand/`         | The motifs: `FireCircle`, `BreathPacer`, `SeatBar`, `Lockup` (the word mark).                          |

## Colour

Five primitives on `:root` (`--p-*`, mirrored in `src/lib/shared/brand.ts`):

| Primitive | Hex       | Use                                                                 |
| --------- | --------- | ------------------------------------------------------------------- |
| paper     | `#efece6` | Stone: the page, text on the dark ground                            |
| ink       | `#1a1d1c` | Basalt: text, rules, the dark ground                                |
| char      | `#0b0d0c` | The deepest basalt: the label on the ember, the dark mode's page    |
| moss      | `#3b4a3a` | The land in drawings, quiet lines on the dark ground                |
| accent    | `#e2491b` | Ember: the fire, the one action, numerals, strike marks, focus ring |

Every other tone is a mix of these (the roles in `@theme`): `ground`, `ground-alt`
(the stone band), `fg`, `fg-soft`, `fg-muted`, `link` (the ember deepened until it
reads as small text), `line`, `line-strong`, `line-bold` (the thick rule and a
control's outline), `moss`, `accent`, `accent-strong`, `on-accent`, `danger`.
Grounds are flat: no gradient, no glow, no shadow.

- The ember is large or drawn only (≥ 3:1); never the colour of small text. Small
  links use `link`.
- The label on the ember is `char`, never ink (ink reads only 4.2:1 there) and
  never white.
- Every text pair ≥ 4.5:1 on every ground in both modes, control lines and the
  ember ≥ 3:1 (`tests/contrast.test.ts`, read from `theme.css`).
- Day and night follow the system (`light-dark()`); `ModeToggle` pins Auto · Hell ·
  Dunkel. The dark ground (`surface-dark`) is ink in both modes and re-declares the
  roles.
- The fire circle drawing has its own land palette (lichen, moss, stone) in
  `fire-scene.ts` and `FireCircle.astro`; people, fire and sky take the roles.

## Type

- Display: Big Shoulders Display, weight 800 (the home statement 900, upper
  case), tight leading. Text: Public Sans. Both variable, self-hosted, preloaded,
  `font-display: optional`.
- Roles: `text-hero` (54–176px, the home statement), `text-poster` (one line across
  the window), `text-page` (a sub-page's title), `text-section` (42–88px),
  `text-sub` (28–40px), `text-index` (a numeral or a letter, 80–240px),
  `text-quote`, `text-lg` (a lead), `text-md` (body, 18px), `text-base` (controls).
- Upper case only in the home statement. No tracked-out small caps labels.

## Space and grid

Content up to 1280px between the side margins (`max-w-page`, `px-gutter`). Grounds
and bands run from edge to edge. What breaks out uses `--edge`, the distance from
the content to the window: the photograph and the "Das musst du nicht" rows run to
the window's edge, the CHAOS rows span it, the title "Das musst du nicht" starts in
the left margin. Sections are wide and open (`py-section`, 56px → 128px).

## Shape

- Straight edges, no radius anywhere.
- `cut`: buttons cut at the lower right corner (0.7rem); `cut-lg`: photographs and
  the next-evening slab (2.5rem).
- `Section cut="up" | "down"`: a diagonal top edge, the section climbing over the
  one before it. Alternate stone (`ground`) and the stone band (`alt`) or the dark
  ground along the page.
- Thick rules (2–4px, `line-bold`) instead of boxes and cards. Inputs have a 2px
  edge, a refused field 3px in `danger`.
- No shadow, no gradient, no rounded card.

## Motifs

- **The fire circle** (`FireCircle`): the plain, the fire, eight seated men, the
  free place at the front outlined in the ember. Without people at the foot of a
  page, with sparks in an opening.
- **The breath** (`BreathPacer`, the curve in `Breath`): about four seconds in, six
  out.
- **The strike** (`data-strike`): one slanted ember stroke through what a man does
  not have to do.
- **The seat bar** (`SeatBar`): every chair of an evening as a slot, taken ones
  filled.
- **The word mark** (`Lockup`): the brand name in the display face, nothing beside
  it. The favicon is the breath hexagon (`brand/logo/logo.svg`).
- Not used: mandalas, lotus, chakras, pastel palettes, mountains as the main
  motif, stock photos.

## Motion

Physical and slow; transforms and opacity only; everything rests under reduced
motion.

- The opening arrives once on load (`data-opening`, `data-enter`).
- The fire: sparks rise, three shards of smoke drift up, the flames flicker (three layers at their own pace).
- The breath: the pacer's hexagon and the ember segment on the curve, 10s a breath.
- Scroll (scroll and view timelines, no script): an ember line at the left edge
  grows with the page, the horizon's ridges drift at their depth, titles and
  numerals slide in once along the diagonal (`data-reveal`).
- What answers the hand: buttons move 2px up the diagonal under the pointer and
  settle when pressed; the FAQ's plus turns into a cross.
- Page change: the new page wipes in behind a slanted edge (cross-document view
  transition); the header stays put.
- After a registration the next free slot of the seat bar fills.

### Lighthouse

Run it against a production build (`bun run build`, then the server on a disposable
database) for the home page on mobile and desktop and for any page whose motion
changed: `bunx lighthouse <url> --only-categories=performance,accessibility,best-practices,seo`
(add `--preset=desktop`). Hold: CLS 0, no forced reflow, no non-composited
animations on scrolling text.

## Home

Opening (statement, pacer, lead, two actions, the fire circle with sparks) → the
next evening as a basalt slab over the fire's foot (or the sign-up while none is
planned) → four facts → "Das musst du nicht" (stone band) → "So läuft ein Abend"
(four ember numerals on thick rules) → "Erst atmen, dann reden" (dark, the curve,
the pacer, one quote) → "Grundregeln" (CHAOS, the host's three terms) → Markus
(stone band, photograph) → voices → questions (stone band) → the fire without
people, then the dates by mail on the dark ground → footer.
