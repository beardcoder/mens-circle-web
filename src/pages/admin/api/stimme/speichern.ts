import { createHandlers, form } from '@actions/guards'
import { testimonial, voiceChange } from '@actions/testimonials'

export const POST = createHandlers(form(voiceChange), (c) => c.json(testimonial.update(c.req.valid('form'))))
