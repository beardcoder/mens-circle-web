import { expect, test } from 'bun:test'

import { type Child, currentPage, cx, raw, renderView } from '@lib/jsx'

const render = (view: () => Child) => renderView({ url: new URL('https://example.test/a'), site: new URL('https://example.test'), analytics: null }, view)

test('text and attribute values are escaped; only markup made on purpose is not', () => {
  const visitor = '<script>alert("x")</script> & "du"'

  expect(render(() => <p title={visitor}>{visitor}</p>)).toBe(
    '<p title="<script>alert(&quot;x&quot;)</script> &amp; &quot;du&quot;">&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &quot;du&quot;</p>',
  )
  expect(render(() => <div>{raw('<b>fett</b>')}</div>)).toBe('<div><b>fett</b></div>')
  expect(render(() => <script type="application/ld+json" set:html={'{"a":"\\u003c"}'} />)).toBe('<script type="application/ld+json">{"a":"\\u003c"}</script>')
})

test('attributes render as the pages always had them', () => {
  expect(render(() => <input type="checkbox" required checked={false} disabled={undefined} value={0} />)).toBe('<input type="checkbox" required value="0">')
  expect(render(() => <button aria-expanded={false} data-open hidden={null} />)).toBe('<button aria-expanded="false" data-open></button>')
  expect(render(() => <img src="/a.avif" alt="" />)).toBe('<img src="/a.avif" alt="">')
})

test('children: lists, fragments, numbers and nothing', () => {
  const Item = ({ label }: { label: string }) => <li>{label}</li>

  expect(
    render(() => (
      <>
        <ul>
          {['a', 'b'].map((label) => (
            <Item label={label} />
          ))}
        </ul>
        {0}
        {false}
        {null}
        {undefined}
      </>
    )),
  ).toBe('<ul><li>a</li><li>b</li></ul>0')
})

test('a class list drops the empty parts and repeats', () => {
  expect(cx('a b', false, null, ['c', ['a', undefined]], '  d ')).toBe('a b c d')
})

test('the page context holds only during a render', () => {
  expect(render(() => currentPage().url.pathname)).toBe('/a')
  expect(() => currentPage()).toThrow()
})
