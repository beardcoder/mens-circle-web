/**
 * The site's script, built by Vite (vite.config.ts) and loaded by SiteLayout: it renders
 * the page's client components (islands) in the browser. A page without one does nothing.
 */
import EventDock from '@components/site/event/EventDock'
import EventMap from '@components/site/event/EventMap'
import EventSignUp from '@components/site/event/EventSignUp'
import BackToTop from '@components/site/BackToTop'
import CancelForm from '@components/site/forms/CancelForm'
import NewsletterForm from '@components/site/forms/NewsletterForm'
import TestimonialForm from '@components/site/forms/TestimonialForm'
import ModeToggle from '@components/site/ModeToggle'
import PhoneMenu from '@components/site/PhoneMenu'
import PrintButton from '@components/site/PrintButton'

import { mount } from './mount'

mount([PhoneMenu, ModeToggle, BackToTop, EventDock, EventMap, EventSignUp, NewsletterForm, TestimonialForm, CancelForm, PrintButton])
