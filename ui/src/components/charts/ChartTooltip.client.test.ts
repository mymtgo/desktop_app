import { describe, expect, it } from 'vitest'
import type { ChartRangeSummary } from '@/lib/charts'
import { findAll, hasClass, mountFake, textOf } from '@/replay/replayTestHarness'

const { default: ChartTooltip } = await import('./ChartTooltip.vue')
const { default: ChartTooltipRow } = await import('./ChartTooltipRow.vue')
const { default: ChartTooltipDecks } = await import('./ChartTooltipDecks.vue')
const { default: ChartRangeTooltip } = await import('./ChartRangeTooltip.vue')

const deck = (name: string, wins: number, losses: number) => ({ key: name, name, wins, losses, draws: 0 })

describe('the chart tooltip', () => {
  it('is a popover with its heading', () => {
    const mounted = mountFake(ChartTooltip, { heading: '3 Mar 2026', style: { left: '12px' } })
    expect(mounted.warnings).toEqual([])
    const box = mounted.root.children[0]
    expect(hasClass(box, 'bg-popover')).toBe(true)
    expect(hasClass(box, 'pointer-events-none')).toBe(true)
    expect(textOf(box)).toBe('3 Mar 2026')
  })

  it('a row shows a record with its coloured win rate', () => {
    const mounted = mountFake(ChartTooltipRow, { label: 'Record', record: '3-1', rate: 75 })
    expect(mounted.warnings).toEqual([])
    expect(textOf(mounted.root)).toContain('Record')
    expect(textOf(mounted.root)).toContain('3-1')
    const rate = findAll(mounted.root, (node) => hasClass(node, 'text-success'))
    expect(rate.map((node) => textOf(node).trim())).toEqual(['75%'])
  })

  it('a row shows a move with its coloured change, and a divider when asked', () => {
    const mounted = mountFake(ChartTooltipRow, {
      label: 'Trend',
      move: { text: '60% → 55%', change: '-5 pts', direction: 'down' },
      divider: true,
    })
    expect(textOf(mounted.root)).toContain('60% → 55%')
    expect(findAll(mounted.root, (node) => hasClass(node, 'text-destructive')).map((node) => textOf(node))).toEqual(['-5 pts'])
    expect(hasClass(mounted.root.children[0], 'border-t')).toBe(true)
  })

  it('lists the most played decks and sums the rest', () => {
    const mounted = mountFake(ChartTooltipDecks, {
      decks: [deck('A', 4, 0), deck('B', 3, 0), deck('C', 2, 0), deck('D', 1, 1)],
    })
    const text = textOf(mounted.root)
    expect(text).toContain('A')
    expect(text).toContain('C')
    expect(text).not.toContain('D')
    expect(text).toContain('+1 more')
  })

  it('lists nothing without decks', () => {
    const mounted = mountFake(ChartTooltipDecks, { decks: [] })
    expect(textOf(mounted.root)).toBe('')
  })

  it('the range tooltip shows the record, the trend and the decks', () => {
    const summary: ChartRangeSummary = {
      heading: '1 Mar 2026 – 4 Mar 2026 · 4 matches',
      record: { wins: 3, losses: 1, draws: 0, rate: 75 },
      trend: { text: '50% → 60%', change: '+10 pts', direction: 'up' },
      decks: [deck('Burn', 3, 1)],
    }
    const mounted = mountFake(ChartRangeTooltip, { summary, trendLabel: 'Running win rate' })
    expect(mounted.warnings).toEqual([])
    const text = textOf(mounted.root)
    expect(text).toContain('4 matches')
    expect(text).toContain('75% win rate')
    expect(text).toContain('Running win rate')
    expect(text).toContain('+10 pts')
    expect(text).toContain('Burn')
  })

  it('the range tooltip says so without matches and leaves out a missing trend', () => {
    const summary: ChartRangeSummary = {
      heading: '1 Mar 2026',
      record: { wins: 0, losses: 0, draws: 0, rate: null },
      trend: null,
      decks: [],
    }
    const text = textOf(mountFake(ChartRangeTooltip, { summary }).root)
    expect(text).toContain('No matches')
    expect(text).not.toContain('Trend')
  })
})
