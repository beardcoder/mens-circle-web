/**
 * The one script of the site and the back office, built by Vite (vite.config.ts) and loaded
 * by SiteLayout and AdminLayout. Every form is sent by fetch (lib/form.ts). Each
 * component with a behaviour keeps it beside itself (`<Component>.client.ts`); each
 * finds its elements by `data-*` and does nothing on a page without them.
 */
import { enhanceForms } from '@lib/form'

import '../components/site/Header.client'
import '../components/site/ModeToggle.client'
import '../components/site/BackToTop.client'
import '../components/site/event/EventDock.client'
import '../components/site/event/EventMapSection.client'
import '../components/site/event/EventRegister.client'
import '../components/site/forms/TestimonialForm.client'

enhanceForms()
