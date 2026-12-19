/** Behaviour of TestimonialForm.tsx; runs on every page (src/client/site.ts). */
import { enhanceForms } from '@lib/form'

enhanceForms('testimonial')

/** Live character count under the textarea; reset with the form. */
function initCharCount(): void {
  const quote = document.querySelector<HTMLTextAreaElement>('form[data-form="testimonial"] #quote')
  const count = quote?.form?.querySelector('[data-char-count]')

  if (!quote || !count) return

  const update = (): void => {
    count.textContent = String(quote.value.length)
  }

  quote.addEventListener('input', update)
  quote.form?.addEventListener('reset', () => setTimeout(update))
}

initCharCount()
