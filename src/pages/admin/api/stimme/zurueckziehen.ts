import { ref } from '@actions/fields'
import { createHandlers, form } from '@actions/guards'
import { testimonial } from '@actions/testimonials'

export const POST = createHandlers(form(ref), (c) => c.json(testimonial.unpublish(c.req.valid('form').id)))
