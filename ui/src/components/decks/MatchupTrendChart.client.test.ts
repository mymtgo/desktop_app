import { describe, expect, it, vi } from 'vitest'
import type { MatchHistoryView } from '@/bindings'
import { dragAcross, hoverAt, scrubRect } from '@/components/charts/chartScrubTesting'
import { findAll, mountFake, textOf } from '@/replay/replayTestHarness'

// The fake renderer has no layout, so the chart would never get a width and never draw its svg.
vi.mock('@vueuse/core', async (importOriginal) => {
  const { ref } = await import('vue')
  return { ...(await importOriginal<object>()), useElementSize: () => ({ width: ref(400), height: ref(140) }) }
})

const { default: MatchupTrendChart } = await import('./MatchupTrendChart.vue')

function match(outcome: string, dateLabel: string): MatchHistoryView {
  return {
    token: `q-${dateLabel}`,
    startedAtMs: 0,
    dateLabel,
    isLeague: false,
    opponent: 'Qopponent',
    score: outcome === 'win' ? '2-0' : '0-2',
    outcome,
    gameResults: [],
  }
}

/** Newest first, as the drawer reads it: oldest is a loss, then win, win, loss. */
const HISTORY = [match('loss', 'Mar 4'), match('win', 'Mar 3'), match('win', 'Mar 2'), match('loss', 'Mar 1')]

describe('the matchup trend chart', () => {
  it('hovering a match keeps its tooltip', async () => {
    const mounted = mountFake(MatchupTrendChart, { history: HISTORY })
    hoverAt(scrubRect(mounted.root), 0)
    await mounted.settle()
    const text = textOf(mounted.root)
    expect(text).toContain('Mar 1')
    expect(text).toContain('Qopponent')
    expect(text).toContain('Loss 0-2')
    expect(text).toContain('After this match:')
  })

  it('dragging across matches sums them up with the running win rate before and after', async () => {
    const mounted = mountFake(MatchupTrendChart, { history: HISTORY })
    dragAcross(scrubRect(mounted.root), 150, 1000)
    await mounted.settle()
    expect(findAll(mounted.root, (node) => node.props['data-selection'] !== undefined)).toHaveLength(1)
    const range = findAll(mounted.root, (node) => node.props['data-range-tooltip'] !== undefined)
    expect(range).toHaveLength(1)
    const text = textOf(range[0])
    expect(text).toContain('Mar 2 – Mar 4 · 3 matches')
    expect(text).toContain('2-1')
    expect(text).toContain('Running win rate')
    expect(text).toContain('0% → 50%')
    expect(text).toContain('+50 pts')
    expect(text).not.toContain('After this match:')
  })
})
