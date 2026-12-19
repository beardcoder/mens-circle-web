import nav from '@data/navigation.json'
import site from '@data/site.json'

import Container from '@components/shared/Container'
import Lockup from '@components/site/brand/Lockup'
import ModeToggle from '@components/site/ModeToggle'

import { Calendar, type Icon, SocialEmail, SocialGoogle, SocialPhone, SocialWhatsapp } from '../../icons'

/**
 * The compact footer on the dark ground, the same on every page: the word mark
 * with one line about the circle, the navigation, the contact, then the
 * legal links and the display option. No invitation of its own: a page that ends
 * on one sets it itself. A line at its top parts it from a last band on the same
 * dark ground (the home page's dates by mail, a page's closing invitation); after
 * a lighter ground the edge itself parts them.
 */

// `mailto:` and `tel:` stay in place; external profiles open in a new tab,
// announced as part of the accessible name.
const icons: Record<string, Icon> = { email: SocialEmail, google: SocialGoogle, phone: SocialPhone, whatsapp: SocialWhatsapp }
const socialLinks = site.socialLinks.map((link) => {
  const internal = link.type === 'email' || link.type === 'phone'
  const scheme = link.type === 'email' ? 'mailto:' : link.type === 'phone' ? 'tel:' : ''
  const text = link.type === 'email' ? site.contactEmail : link.type === 'phone' ? site.contactPhone : link.label

  return { ...link, href: `${scheme}${link.value}`, internal, text, Icon: icons[link.type] }
})

const footerLink = 'inline-flex min-h-11 items-center gap-3 text-base text-fg hover:underline'

export default function Footer() {
  // Bottom space keeps the last row clear of the fixed back-to-top button.
  return (
    <footer id="footer" class="surface-dark relative overflow-clip pb-24 print:hidden">
      <Container class="relative">
        <div class="grid gap-x-grid gap-y-10 border-t border-line pt-band pb-group sm:grid-cols-2 lg:grid-cols-12">
          <div class="max-w-[38ch] sm:col-span-2 lg:col-span-5">
            <a href="/" class="mb-4 inline-flex min-h-11 items-center text-sub">
              <Lockup />
            </a>
            <p class="text-base text-fg-muted">{site.footerDescription}</p>
          </div>

          <nav aria-label="Fußnavigation" class="lg:col-span-3 lg:col-start-7">
            <h2 class="mb-2 font-bold">Seiten</h2>
            <ul role="list" class="grid grid-cols-2 gap-x-5 sm:grid-cols-1">
              {nav.footerPrimary.map((item) => (
                <li>
                  <a href={item.url} class={footerLink} data-umami-event="footer-link">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div class="lg:col-span-3 lg:col-start-10">
            <h2 class="mb-2 font-bold">Kontakt</h2>
            <ul role="list">
              {socialLinks.map((link) => (
                <li>
                  <a
                    href={link.href}
                    target={link.internal ? undefined : '_blank'}
                    rel={link.internal ? undefined : 'noopener noreferrer'}
                    data-umami-event="social-click"
                    data-umami-event-platform={link.type}
                    class={footerLink}
                  >
                    <link.Icon aria-hidden="true" class="size-4.5 shrink-0 text-fg-muted" />
                    <span>
                      {link.text}
                      {!link.internal && <span class="sr-only"> (öffnet in neuem Tab)</span>}
                    </span>
                  </a>
                </li>
              ))}
              {nav.footerContact.map((item) => (
                <li>
                  <a href={item.url} class={footerLink} data-umami-event="footer-link">
                    <Calendar aria-hidden="true" class="size-4.5 shrink-0 text-fg-muted" />
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line pt-6">
          <p class="text-sm text-fg-muted">{site.footerText}</p>
          <div class="flex flex-wrap items-center gap-x-6">
            <nav aria-label="Rechtliches" class="flex flex-wrap gap-x-6">
              {nav.footerLegal.map((item) => (
                <a href={item.url} data-umami-event="footer-link" class="inline-flex min-h-11 items-center text-base text-fg-muted underline hover:text-fg">
                  {item.label}
                </a>
              ))}
            </nav>
            <ModeToggle />
          </div>
        </div>
      </Container>
    </footer>
  )
}
