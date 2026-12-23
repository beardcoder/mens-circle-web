import nav from '@data/navigation.json'
import site from '@data/site.json'
import { phoneLinks } from '@lib/format'

import Container from '@components/shared/Container'
import Icon from '@components/shared/Icon'
import Lockup from '@components/site/brand/Lockup'
import ModeToggle from '@components/site/ModeToggle'

const footerLink = 'inline-flex min-h-11 items-center gap-3 text-base text-fg hover:underline'

export default function Footer() {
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
              <li>
                <a
                  href={site.whatsappCommunityLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="social-click"
                  data-umami-event-platform="whatsapp"
                  class={footerLink}
                >
                  <Icon name="whatsapp" class="size-4.5 shrink-0 text-fg-muted" />
                  <span>
                    WhatsApp-Gruppe<span class="sr-only"> (öffnet in neuem Tab)</span>
                  </span>
                </a>
              </li>
              <li>
                <a href={`mailto:${site.contactEmail}`} data-umami-event="social-click" data-umami-event-platform="email" class={footerLink}>
                  <Icon name="email" class="size-4.5 shrink-0 text-fg-muted" />
                  <span>{site.contactEmail}</span>
                </a>
              </li>
              <li>
                <a href={phoneLinks(site.contactPhone)?.tel} data-umami-event="social-click" data-umami-event-platform="phone" class={footerLink}>
                  <Icon name="phone" class="size-4.5 shrink-0 text-fg-muted" />
                  <span>{site.contactPhone}</span>
                </a>
              </li>
              <li>
                <a
                  href={site.googleProfile}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="social-click"
                  data-umami-event-platform="google"
                  class={footerLink}
                >
                  <Icon name="place" class="size-4.5 shrink-0 text-fg-muted" />
                  <span>
                    Google-Profil<span class="sr-only"> (öffnet in neuem Tab)</span>
                  </span>
                </a>
              </li>
              {nav.footerContact.map((item) => (
                <li>
                  <a href={item.url} class={footerLink} data-umami-event="footer-link">
                    <Icon name="calendar" class="size-4.5 shrink-0 text-fg-muted" />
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
