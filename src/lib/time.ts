const TIME_ZONE = 'Europe/Berlin'

const DAY_MS = 86_400_000

interface BerlinClock {
  day: string
  minutes: number
}

const clockFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export const berlinClock = (now: Date = new Date()): BerlinClock => {
  const parts = Object.fromEntries(clockFormat.formatToParts(now).map((p) => [p.type, p.value]))

  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  }
}

export const todayBerlin = (now: Date = new Date()): string => berlinClock(now).day

export const addDays = (day: string, n: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)

export const parseClockTime = (value: string | null | undefined): number | null => {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? '')

  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])

  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null
}

export const eventDay = (value: string | null | undefined): string => {
  const match = /^\d{4}-\d{2}-\d{2}/.exec(value ?? '')

  return match ? match[0] : ''
}

const noon = (day: string): Date | null => {
  const d = eventDay(day)

  return d ? new Date(`${d}T12:00:00Z`) : null
}

const formatDay = (day: string, options: Intl.DateTimeFormatOptions): string => {
  const date = noon(day)

  return date ? new Intl.DateTimeFormat('de-DE', { ...options, timeZone: 'UTC' }).format(date) : ''
}

export const formatDateLong = (day: string): string => formatDay(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const formatDayMonthYear = (day: string): string => formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' })

export const formatDateShort = (day: string): string => formatDay(day, { day: '2-digit', month: '2-digit', year: 'numeric' })

export const formatTimeRange = (start: string, end: string): string => (start ? `${start}${end ? `–${end}` : ''} Uhr` : '')

const offsetFormat = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, timeZoneName: 'longOffset' })

const offsetAt = (instant: number): number => {
  const name = offsetFormat.formatToParts(new Date(instant)).find((p) => p.type === 'timeZoneName')?.value ?? ''
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name)

  return match ? (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 0
}

const formatOffset = (minutes: number): string =>
  `${minutes < 0 ? '-' : '+'}${String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0')}:${String(Math.abs(minutes) % 60).padStart(2, '0')}`

interface ZonedTime {
  date: Date
  iso: string
  wall: string
}

export const zonedTime = (day: string, time: string): ZonedTime | null => {
  const d = eventDay(day)
  const minutes = parseClockTime(time)

  if (!d || minutes === null) return null

  const wallAsUtc = Date.parse(`${d}T00:00:00Z`) + minutes * 60_000
  const offset = offsetAt(wallAsUtc - offsetAt(wallAsUtc) * 60_000)
  const date = new Date(wallAsUtc - offset * 60_000)

  return {
    date,
    iso: `${d}T${time}:00${formatOffset(offset)}`,
    wall: `${d.replace(/-/g, '')}T${time.replace(':', '')}00`,
  }
}

export const isPast = (eventDate: string, now: Date = new Date()): boolean => {
  const day = eventDay(eventDate)

  return !!day && day < todayBerlin(now)
}

const instantFormat = new Intl.DateTimeFormat('de-DE', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export const formatInstant = (iso: string | null | undefined): string => {
  const date = iso ? new Date(iso) : null

  return date && !Number.isNaN(date.getTime()) ? instantFormat.format(date) : ''
}
