# Fonts

Both are variable fonts (axis `wght`, 100–900, latin) under the SIL Open Font License 1.1:

- `big-shoulders-display.woff2`: Big Shoulders Display
  (© The Big Shoulders Project Authors, <https://github.com/xotypeco/big_shoulders>),
  the titles at 800, the home statement at 900.
- `public-sans.woff2`: Public Sans
  (© USWDS, <https://github.com/uswds/public-sans>), the running text.

The Astro Fonts API serves them (`astro.config.mjs`, local provider). The mail
templates load copies from `src/assets/mail/` (`big-shoulders-display.woff2`,
`public-sans.woff2`); the other files there stay for mails already sent.
