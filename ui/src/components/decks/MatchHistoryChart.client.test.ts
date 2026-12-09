import { afterEach, describe, expect, it, vi } from 'vitest'
import { dragAcross, hoverAt, scrubRect } from '@/components/charts/chartScrubTesting'
import { findAll, mountFake, textOf } from '@/replay/replayTestHarness'

// The fake renderer has no layout, so the chart would never get a width and never draw its svg.
vi.mock('@vueuse/core', async (importOriginal) => {
  const { ref } = await import('vue')
  return { ...(await importOriginal<object>()), useElementSize: () => ({ width: ref(600), height: ref(400) }) }
})

const { default: MatchHistoryChart } = await import('./MatchHistoryChart.vue')

/** A remembered chart mode, and the keys it was read and written under. */
function rememberedMode(mode: string) {
  const read: string[] = []
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => {
      read.push(key)
      return mode
    },
    setItem: () => {},
  })
  return read
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the match history chart', () => {
  it('keeps the deck page as it was by default', () => {
    const read = rememberedMode('winrate')
    const mounted = mountFake(MatchHistoryChart, { data: [], timeframe: 'alltime' })
    expect(mounted.warnings).toEqual([])
    const text = textOf(mounted.root)
    expect(text).toContain('Performance History')
    expect(text).toContain('Sessions')
    expect(text).toContain('Trend')
    expect(text).not.toContain('cumulative')
    expect(read).toEqual(['deck:performance-chart-mode'])
    const sized = findAll(mounted.root, (node) => (node.props.style as { height?: string } | undefined)?.height === '400px')
    expect(sized).toHaveLength(1)
  })

  it('takes the dashboard title, storage key and height', () => {
    const read = rememberedMode('winrate')
    const mounted = mountFake(MatchHistoryChart, {
      data: [],
      timeframe: 'week',
      title: '',
      storageKey: 'dashboard:results-chart-mode',
      height: 260,
    })
    expect(mounted.warnings).toEqual([])
    const text = textOf(mounted.root)
    expect(text).not.toContain('Performance History')
    expect(findAll(mounted.root, (node) => node.tag === 'h3')).toHaveLength(0)
    expect(read).toEqual(['dashboard:results-chart-mode'])
    const sized = findAll(mounted.root, (node) => (node.props.style as { height?: string } | undefined)?.height === '260px')
    expect(sized).toHaveLength(1)
  })

  const DAYS = [
    { day: '2026-03-01', wins: 2, losses: 1, draws: 0, winRate: 67, trend: 67 },
    { day: '2026-03-02', wins: 0, losses: 0, draws: 0, winRate: null, trend: 67 },
    { day: '2026-03-03', wins: 1, losses: 2, draws: 0, winRate: 33, trend: 50 },
    {
      day: '2026-03-04',
      wins: 3,
      losses: 0,
      draws: 0,
      winRate: 100,
      trend: 67,
      decks: [{ key: 'a', name: 'Burn', wins: 3, losses: 0, draws: 0 }],
    },
  ]

  it('hovering a day keeps its tooltip', async () => {
    rememberedMode('winrate')
    const mounted = mountFake(MatchHistoryChart, { data: DAYS, timeframe: 'week' })
    hoverAt(scrubRect(mounted.root), 1000)
    await mounted.settle()
    const text = textOf(mounted.root)
    expect(text).toContain('100% win rate')
    expect(text).toContain('3W - 0L')
    expect(text).toContain('Burn')
    expect(findAll(mounted.root, (node) => node.props['data-range-tooltip'] !== undefined)).toEqual([])
  })

  it('dragging across days sums them up, with the trend in the win rate mode', async () => {
    rememberedMode('winrate')
    const mounted = mountFake(MatchHistoryChart, { data: DAYS, timeframe: 'week' })
    dragAcross(scrubRect(mounted.root), 300, 1000)
    await mounted.settle()
    const range = findAll(mounted.root, (node) => node.props['data-range-tooltip'] !== undefined)
    expect(range).toHaveLength(1)
    const text = textOf(range[0])
    expect(text).toContain('6 matches')
    expect(text).toContain('67% win rate')
    expect(text).toContain('4-2')
    expect(text).toContain('67% \u2192 67%')
    expect(text).toContain('Burn')
  })

  it('the counts mode sums a range up without the trend', async () => {
    rememberedMode('counts')
    const mounted = mountFake(MatchHistoryChart, { data: DAYS, timeframe: 'week' })
    dragAcross(scrubRect(mounted.root), 0, 1000)
    await mounted.settle()
    const range = findAll(mounted.root, (node) => node.props['data-range-tooltip'] !== undefined)
    expect(range).toHaveLength(1)
    expect(textOf(range[0])).toContain('6-3')
    expect(textOf(range[0])).not.toContain('Trend')
  })
})
