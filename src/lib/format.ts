/** "Musterstraße 1, 94315 Straubing", from whichever parts are set. */
export const fullAddress = (ev: { street: string; postal_code: string; city: string }): string =>
  [ev.street, [ev.postal_code, ev.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')

/** A phone number as `tel:` and wa.me take it: digits with the country code (German numbers assumed). */
export const phoneLinks = (phone: string): { tel: string; whatsapp: string } | null => {
  const digits = phone.replace(/[^\d+]/g, '')

  if (digits.replace(/\D/g, '').length < 6) return null

  const international = digits.startsWith('+') ? digits : digits.startsWith('00') ? `+${digits.slice(2)}` : `+49${digits.replace(/^0/, '')}`

  return { tel: `tel:${international}`, whatsapp: `https://wa.me/${international.slice(1)}` }
}
