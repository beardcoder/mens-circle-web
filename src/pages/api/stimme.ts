import { createHandlers, form, limit } from '@actions/guards'
import { submissionFields, testimonial } from '@actions/testimonials'

export const POST = createHandlers(limit('testimonial', 3), form(submissionFields), (c) => c.json(testimonial.submit(c.req.valid('form'))))
