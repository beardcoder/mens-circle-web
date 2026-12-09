/** The sign-up for the dates by mail (`newsletter.subscribe`). */
import { z } from 'astro/zod'

import { visitorEmail, website } from '@lib/fields'

export const subscribeFields = z.object({ email: visitorEmail, website })
