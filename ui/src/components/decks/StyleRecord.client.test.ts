import { describe, expect, it } from 'vitest'
import type { StyleRecordView } from '@/bindings'
import { htmlText, renderHtml } from '@/replay/replayTestHarness'

const { default: StyleRecord } = await import('./StyleRecord.vue')

const STYLES: StyleRecordView[] = [
  { key: 'aggro', label: 'Aggro', matches: 6, wins: 4, losses: 2, draws: 0, winRate: 67, record: '4 - 2' },
  { key: null, label: 'Unclassified', matches: 3, wins: 1, losses: 2, draws: 0, winRate: 33, record: '1 - 2' },
]

describe('the record by style block', () => {
  it('shows a row per style with its label, matches and win rate', async () => {
    const { html, warnings } = await renderHtml(StyleRecord, { styles: STYLES })
    expect(warnings).toEqual([])
    const text = htmlText(html)
    expect(text).toContain('Aggro')
    expect(text).toContain('6 matches')
    expect(text).toContain('67%')
    expect(text).toContain('Unclassified')
    expect(text).toContain('3 matches')
    expect(html).toContain('bg-style-aggro')
    expect(html).toContain('bg-style-unclassified')
  })

  it('renders nothing for an empty list', async () => {
    const { html } = await renderHtml(StyleRecord, { styles: [] })
    expect(htmlText(html)).toBe('')
  })
})
