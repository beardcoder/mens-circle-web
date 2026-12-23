# Fonts

Both are variable fonts (axis `wght`, 100–900, latin) under the SIL Open Font License 1.1:

- `big-shoulders-display.woff2`: Big Shoulders Display
  (© The Big Shoulders Project Authors, <https://github.com/xotypeco/big_shoulders>),
  the titles at 800, the home statement at 900.
- `public-sans.woff2`: Public Sans
  (© USWDS, <https://github.com/uswds/public-sans>), the running text.

The build copies them to `/assets/` under hashed names (`vite build`);
`src/styles/fonts.css` declares them with metric-matched fallbacks and the layouts
preload them. The mails load the same files from `/fonts/mail/` (src/app.tsx), a
name that does not change with the build.

The flyer PDF (`src/server/flyer.ts`) embeds static TrueType cuts of the same faces
from `src/assets/pdf-fonts/`: `display-800.ttf` (Big Shoulders Display 800),
`text-400.ttf` and `text-700.ttf` (Public Sans 400 and 700).
