import { createHandlers, form } from '@actions/guards'
import { testimonial, voiceFields } from '@actions/testimonials'

export const POST = createHandlers(form(voiceFields), (c) => c.json(testimonial.create(c.req.valid('form'))))
