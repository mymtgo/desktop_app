import { describe, expect, it } from 'vitest'
import type { StyleShareView } from '@/bindings'
import { htmlText, renderHtml } from '@/replay/replayTestHarness'

const { default: StyleStrip } = await import('./StyleStrip.vue')

function share(key: string | null, label: string, value: number | null, change: number | null): StyleShareView {
  return { key, label, matches: 10, share: value, change }
}

const OPPONENTS = [share('aggro', 'Aggro', 24.6, -0.5), share('control', 'Control', 75.4, 1.1), share(null, 'Unclassified', 0, null)]

describe('the style strip', () => {
  it('shows a cell per style with its colour, share, signed change and matches', async () => {
    const { html, warnings } = await renderHtml(StyleStrip, { styles: OPPONENTS })
    expect(warnings).toEqual([])
    const text = htmlText(html)
    expect(text).toContain('Aggro 24.6% -0.5')
    expect(text).toContain('Control 75.4% +1.1')
    expect(text).toContain('10 matches')
    expect(html).toContain('bg-style-aggro')
    expect(html).toContain('bg-style-unclassified')
    expect(html.match(/data-cell/g)).toHaveLength(3)
  })

  it('shows no change for a style without one', async () => {
    const { html } = await renderHtml(StyleStrip, { styles: OPPONENTS })
    const text = htmlText(html)
    expect(text).toContain('Unclassified 0.0% 10 matches')
  })

  it('renders nothing with fewer than two styles', async () => {
    const empty = await renderHtml(StyleStrip, { styles: [] })
    expect(htmlText(empty.html)).toBe('')
    const one = await renderHtml(StyleStrip, { styles: [share(null, 'Unclassified', 100, null)] })
    expect(htmlText(one.html)).toBe('')
  })
})
