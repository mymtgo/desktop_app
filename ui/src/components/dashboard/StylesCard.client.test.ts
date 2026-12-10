import { describe, expect, it } from 'vitest'
import type { StyleRecordView } from '@/bindings'
import { htmlText, renderHtml } from '@/replay/replayTestHarness'

const { default: StylesCard } = await import('./StylesCard.vue')

const STYLES: StyleRecordView[] = [
  { key: 'combo', label: 'Combo', matches: 1, wins: 1, losses: 0, draws: 0, winRate: 100, record: '1 - 0' },
  { key: 'ramp', label: 'Ramp', matches: 4, wins: 1, losses: 3, draws: 0, winRate: 25, record: '1 - 3' },
]

describe('the Against each style card', () => {
  it('is titled, and shows a row per style with its record and win rate', async () => {
    const { html, warnings } = await renderHtml(StylesCard, { styles: STYLES })
    expect(warnings).toEqual([])
    const text = htmlText(html)
    expect(text).toContain('Against each style')
    expect(text).toContain('Combo')
    expect(text).toContain('1 match')
    expect(text).toContain('Ramp')
    expect(text).toContain('4 matches')
    expect(text).toContain('25%')
    expect(html).toContain('meter-fill')
    // Not links.
    expect(html).not.toContain('<a')
  })

  it('renders nothing for an empty list', async () => {
    const { html } = await renderHtml(StylesCard, { styles: [] })
    expect(htmlText(html)).toBe('')
  })
})
