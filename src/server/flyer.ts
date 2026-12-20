/**
 * The A4 flyer of one evening as a vector PDF (`/event/<slug>/flyer.pdf`): the
 * statement, the fire circle drawing, the date on a basalt slab cut at one corner,
 * three short promises and where to sign up. Pure apart from pdfkit: the fonts come
 * in as bytes (bundled by the route `pages/event/[slug]/flyer.pdf.ts`, the files in tests).
 */
import PDFDocument from 'pdfkit'

import site from '@data/site.json'
import { BRAND, MAIL } from '@lib/brand/palette'
import type { EventDTO } from '@lib/event'
import {
  atSeat,
  figure,
  figureLit,
  FIRE,
  flames,
  freeSeat,
  ground,
  horizon,
  logs,
  seats,
  seatsBehind,
  seatsInFront,
  stars,
  stones,
  tones,
} from '@lib/fire-scene'
import { fullAddress } from '@lib/format'
import { formatDateLong, formatTimeRange } from '@lib/time'

export interface FlyerFonts {
  /** Big Shoulders Display 800. */
  display: Buffer
  /** Public Sans 400 and 700. */
  text: Buffer
  bold: Buffer
}

type FlyerEvent = Pick<EventDTO, 'slug' | 'title' | 'event_date' | 'start_time' | 'end_time' | 'location' | 'street' | 'postal_code' | 'city'>

const W = 595.28 // A4 in points
const H = 841.89
const M = 42 // the page's margin
const SCENE_HEIGHT = 520
const PROMISES = ['Auf Spendenbasis', 'Ohne Vorerfahrung', 'Zuhören reicht']

export const renderFlyer = (event: FlyerEvent, siteUrl: string, fonts: FlyerFonts): Promise<Buffer> => {
  const date = formatDateLong(event.event_date)
  // No standard font (`font: ''`): pdfkit would load Helvetica from its package folder,
  // which the compiled executable does not carry; every text below sets its own font.
  const doc = new PDFDocument({ size: 'A4', margin: 0, font: '', info: { Title: `${site.siteName}, ${date}`, Author: site.siteName } })
  const chunks: Buffer[] = []

  doc.on('data', (chunk: Buffer) => chunks.push(chunk))

  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })

  doc.registerFont('display', fonts.display)
  doc.registerFont('text', fonts.text)
  doc.registerFont('bold', fonts.bold)

  // Scene coordinates (1440 × 520) to the page: enlarged, centred on the fire, the sides run off the page.
  const k = 0.55
  const sceneTop = 296
  const place = (points: string): [number, number][] =>
    points.split(' ').map((pair) => {
      const [x = 0, y = 0] = pair.split(',').map(Number)

      return [W / 2 + (x - FIRE.x) * k, sceneTop + y * k]
    })
  const poly = (points: string, fill: string, opacity = 1): void => {
    doc
      .fillOpacity(opacity)
      .polygon(...place(points))
      .fill(fill)
      .fillOpacity(1)
  }

  doc.rect(0, 0, W, H).fill(BRAND.paper)

  doc.font('display').fontSize(17).fillColor(BRAND.ink).text(site.siteName, M, 36, { lineBreak: false })
  doc
    .font('text')
    .fontSize(10)
    .fillColor(MAIL.muted)
    .text('Raum Straubing', M, 40, { width: W - 2 * M, align: 'right' })
  doc.rect(M, 66, W - 2 * M, 2).fill(BRAND.ink)

  doc.font('display').fontSize(76).fillColor(BRAND.ink)
  ;['EINER REDET.', 'DIE ANDEREN', 'HÖREN ZU.'].forEach((line, i) => doc.text(line, M, 84 + i * 75, { lineBreak: false }))

  stars.forEach((p) => poly(p, MAIL.muted, 0.55))
  horizon.forEach((layer) => poly(layer.points, layer.fill))
  ground.forEach((layer) => poly(layer.points, layer.fill))
  seats.forEach((s) => poly(s.shadow, tones.shadow, 0.7))
  seatsBehind.forEach((s) => {
    figure.forEach((part) => poly(atSeat(part, s), MAIL.muted))
    figureLit.forEach((facet) => poly(atSeat(facet, s), BRAND.accent, 0.85))
  })
  stones.forEach((stone) => poly(stone.points, stone.fill))
  logs.forEach((p) => poly(p, BRAND.ink))
  poly(flames.outer, tones.flameOuter)
  poly(flames.inner, BRAND.accent)
  poly(flames.core, tones.flameCore)
  doc
    .polygon(...place(freeSeat))
    .lineWidth(1.4)
    .stroke(BRAND.accent)
  seatsInFront.forEach((s) => {
    figure.forEach((part) => poly(atSeat(part, s), BRAND.ink))
    figureLit.forEach((facet) => poly(atSeat(facet, s), BRAND.accent))
  })

  const sceneBottom = sceneTop + SCENE_HEIGHT * k

  doc.rect(0, sceneBottom - 0.5, W, 40).fill(tones.soil)

  // The date on a basalt slab, cut at one corner, with the ember bar.
  const slab = { x: M, y: sceneBottom - 14, w: W - 2 * M, h: 160, cut: 26 }

  doc
    .polygon(
      [slab.x, slab.y],
      [slab.x + slab.w, slab.y],
      [slab.x + slab.w, slab.y + slab.h - slab.cut],
      [slab.x + slab.w - slab.cut, slab.y + slab.h],
      [slab.x, slab.y + slab.h],
    )
    .fill(BRAND.ink)
  doc.rect(slab.x, slab.y, 8, slab.h).fill(BRAND.accent)

  const tx = slab.x + 32
  const tw = slab.w - 64

  doc
    .font('bold')
    .fontSize(11)
    .fillColor(MAIL.linkOnInk)
    .text(event.title, tx, slab.y + 18, { lineBreak: false })
  doc.font('display').fontSize(44)
  const dateSize = Math.min(44, (44 * tw) / doc.widthOfString(date))

  doc
    .fontSize(dateSize)
    .fillColor(BRAND.paper)
    .text(date, tx, slab.y + 32, { lineBreak: false })
  doc
    .font('display')
    .fontSize(30)
    .text(formatTimeRange(event.start_time, event.end_time), tx, slab.y + 80, { lineBreak: false })
  doc
    .font('bold')
    .fontSize(12.5)
    .text(event.location, tx, slab.y + 118, { lineBreak: false })
  doc
    .font('text')
    .fontSize(12.5)
    .fillColor(MAIL.mutedOnInk)
    .text(fullAddress({ street: event.street, postalCode: event.postal_code, city: event.city }), tx, slab.y + 134, { width: tw, lineBreak: false })

  // Three promises, each behind an ember diamond, at the largest size that keeps them on one line.
  const py = slab.y + slab.h + 14
  const gap = 20
  const lineWidth = (): number => PROMISES.reduce((sum, label) => sum + 17 + doc.widthOfString(label), 0) + gap * (PROMISES.length - 1)
  let size = 19

  doc.font('display').fontSize(size)

  while (lineWidth() > W - 2 * M && size > 10) doc.fontSize((size -= 0.5))

  let px = M

  for (const label of PROMISES) {
    doc.polygon([px + 5, py + 4], [px + 10, py + 9], [px + 5, py + 14], [px, py + 9]).fill(BRAND.accent)
    doc.fillColor(BRAND.ink).text(label, px + 17, py, { lineBreak: false })
    px += 17 + doc.widthOfString(label) + gap
  }

  const fy = H - 58
  const host = siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')

  doc.rect(M, fy, W - 2 * M, 2).fill(BRAND.ink)
  doc
    .font('text')
    .fontSize(10)
    .fillColor(MAIL.muted)
    .text('Anmeldung', M, fy + 10, { lineBreak: false })
  doc
    .font('bold')
    .fontSize(14)
    .fillColor(BRAND.ink)
    .text(`${host}/event/${event.slug}`, M, fy + 23, { lineBreak: false })
  doc
    .font('text')
    .fontSize(10)
    .fillColor(MAIL.muted)
    .text('Fragen', M, fy + 10, { width: W - 2 * M, align: 'right' })
  doc
    .font('bold')
    .fontSize(14)
    .fillColor(BRAND.ink)
    .text(site.contactEmail, M, fy + 23, { width: W - 2 * M, align: 'right' })

  doc.end()

  return finished
}
