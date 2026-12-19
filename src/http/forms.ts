/**
 * A posted form as an action's schema reads it, the way Astro's form actions read it:
 * an empty or missing field is `null` (`undefined` where the field is optional), a
 * number field a number, a boolean field whether it was sent (a ticked checkbox).
 * Then the schema decides; a refused input is an `InputError` with the first message per field.
 */
import { flattenError, type output, type ZodObject, type ZodType } from 'zod'

/** A form the schema refused: the first message per field. */
export class InputError extends Error {
  constructor(readonly fields: Record<string, string>) {
    super('Bitte prüfe die markierten Angaben.')
  }
}

type Kind = 'boolean' | 'number' | 'other'

interface Unwrapped {
  kind: Kind
  optional: boolean
  fallback?: () => unknown
}

/** The field's own type under optional, nullable, default and pipes. */
const unwrap = (schema: ZodType): Unwrapped => {
  let current = schema
  let optional = false
  let fallback: (() => unknown) | undefined

  for (;;) {
    const def = current.def as { type: string; innerType?: ZodType; in?: ZodType; defaultValue?: unknown }

    if (def.type === 'optional') optional = true

    if (def.type === 'default' && fallback === undefined) fallback = () => def.defaultValue

    if (def.innerType) current = def.innerType
    else if (def.type === 'pipe' && def.in) current = def.in
    else break
  }

  const { type } = current.def as { type: string }

  return { kind: type === 'boolean' ? 'boolean' : type === 'number' ? 'number' : 'other', optional, fallback }
}

const fieldValue = (form: FormData, name: string, { kind, optional, fallback }: Unwrapped): unknown => {
  if (!form.has(name) && fallback) return fallback()

  if (kind === 'boolean') {
    const value = form.get(name)

    return value === 'true' ? true : value === 'false' ? false : form.has(name)
  }

  const value = form.get(name)

  if (!value) return optional ? undefined : null

  return kind === 'number' ? Number(value) : value
}

/** The schema's fields read from the form. */
export const readForm = (form: FormData, schema: ZodObject): Record<string, unknown> =>
  Object.fromEntries(Object.entries(schema.shape).map(([name, field]) => [name, fieldValue(form, name, unwrap(field as ZodType))]))

/** The parsed input, or an `InputError`. */
export const parseForm = <S extends ZodObject>(form: FormData, schema: S): output<S> => {
  const result = schema.safeParse(readForm(form, schema))

  if (result.success) return result.data

  const fields = flattenError(result.error).fieldErrors as Record<string, string[] | undefined>

  throw new InputError(Object.fromEntries(Object.entries(fields).flatMap(([name, messages]) => (messages?.[0] ? [[name, messages[0]]] : []))))
}

/** A form as typed, to fill it in again (text fields only). */
export const typedValues = (form: FormData): Record<string, string> =>
  Object.fromEntries([...form.entries()].flatMap(([name, value]) => (typeof value === 'string' ? [[name, value]] : [])))
