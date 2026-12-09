/* Inlined in the <head> of every page (SiteLayout, AdminLayout; hashed for the CSP). */
// Before the first paint: a colour mode pinned with ModeToggle (`mc-appearance`), so
// nothing flashes. Without one the page follows the system (theme.css).
try {
  const mode = localStorage.getItem('mc-appearance')

  if (mode === 'light' || mode === 'dark') document.documentElement.dataset.mode = mode
} catch {
  /* localStorage unavailable: the page follows the system. */
}
