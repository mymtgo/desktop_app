import { describe, expect, it } from 'vitest'
import type { RankLineView } from '@/bindings'
import { climbSentence, plottedSteps, rankRangeTooltip, rankTooltip, RANK_CHART_MARGIN, RANK_ICON_SIZE, RANK_POINT_INSET, rankChartModel } from './rank'

const WIDTH = 400
const HEIGHT = 180

function line(fields: Partial<RankLineView> = {}): RankLineView {
  return {
    ladder: 'constructed',
    season: 1,
    seasonStartMs: null,
    seasonEndMs: null,
    current: 'Gold 4',
    points: [
      { atMs: 1_000, steps: 30, label: 'Silver 3', mythic: false, mythicPercentile: null, mythicPlacement: null },
      { atMs: 2_000, steps: 36, label: 'Silver 2', mythic: false, mythicPercentile: null, mythicPlacement: null },
      { atMs: 3_000, steps: 36, label: 'Silver 2', mythic: false, mythicPercentile: null, mythicPlacement: null },
      { atMs: 4_000, steps: 50, label: 'Gold 4', mythic: false, mythicPercentile: null, mythicPlacement: null },
    ],
    gaps: [
      { from: 0, to: 1, kind: 'attributed', changeSteps: 6, ofDeck: true, bestOf: null },
      { from: 1, to: 2, kind: 'quiet', changeSteps: 0, ofDeck: false, bestOf: null },
      { from: 2, to: 3, kind: 'played_elsewhere', changeSteps: 14, ofDeck: false, bestOf: null },
    ],
    matches: [],
    ...fields,
  }
}

describe('rankChartModel', () => {
  it('one segment per gap with its kind', () => {
    const model = rankChartModel(line(), WIDTH, HEIGHT)
    expect(model.segments.map((segment) => segment.kind)).toEqual(['attributed', 'quiet', 'played_elsewhere'])
    for (const segment of model.segments) expect(segment.d).toMatch(/^M[\d.]+,[\d.]+L[\d.]+,[\d.]+$/)
  })

  it('readings take even slots across the plot, whatever their times', () => {
    const model = rankChartModel(line({ seasonStartMs: 0, seasonEndMs: 80_000 }), WIDTH, HEIGHT)
    const xs = model.points.map((point) => point.x)
    const first = RANK_CHART_MARGIN.left + RANK_POINT_INSET
    expect(xs[0]).toBe(first)
    expect(xs[3]).toBe(WIDTH - RANK_CHART_MARGIN.right - RANK_POINT_INSET)
    expect(xs[1] - xs[0]).toBeCloseTo(xs[3] - xs[2])
    expect(model.icons[0].x).toBe(first)
    expect(model.segments[0].d.startsWith(`M${first},`)).toBe(true)
  })

  it("keeps the first reading's icon clear of the class labels", () => {
    // The labels end left of the plot; an icon is centred on its point.
    const model = rankChartModel(line(), WIDTH, HEIGHT)
    expect(model.icons[0].x - RANK_ICON_SIZE / 2).toBeGreaterThan(RANK_CHART_MARGIN.left)
  })

  it("a deck's attributed gap is marked ofDeck", () => {
    const model = rankChartModel(line(), WIDTH, HEIGHT)
    expect(model.segments.map((segment) => segment.ofDeck)).toEqual([true, false, false])
  })

  it('the y axis is zoomed to the tiers reached, class lines labelled and tier lines not', () => {
    // Silver 3 (30) to Gold 4 (50): a tier of room either side, 24 to 60.
    const model = rankChartModel(line(), WIDTH, HEIGHT)
    expect(model.grid.filter((grid) => grid.label).map((grid) => grid.label)).toEqual(['Silver', 'Gold'])
    expect(model.grid).toHaveLength(7)
    const bottom = HEIGHT - RANK_CHART_MARGIN.bottom
    expect(model.grid[0].y).toBeCloseTo(bottom)
    expect(model.points[3].y).toBeLessThan(model.grid[4].y)
  })

  it('a Spark reading sits at the bottom with the Spark icon', () => {
    const model = rankChartModel(
      line({ points: [{ atMs: 1_000, steps: -20, label: 'Spark 4', mythic: false, mythicPercentile: null, mythicPlacement: null }], gaps: [] }),
      WIDTH,
      HEIGHT,
    )
    expect(model.points[0].y).toBeCloseTo(HEIGHT - RANK_CHART_MARGIN.bottom)
    expect(model.grid[0].label).toBe('Spark')
    expect(model.icons[0].url).toContain('constructed_spark_t4')
  })

  it('the limited ladder has no Spark line', () => {
    const model = rankChartModel(
      line({ ladder: 'limited', points: [{ atMs: 1_000, steps: 3, label: 'Bronze 4', mythic: false, mythicPercentile: null, mythicPlacement: null }], gaps: [] }),
      WIDTH,
      HEIGHT,
    )
    expect(model.grid.map((grid) => grid.label).filter(Boolean)).toEqual(['Bronze'])
    expect(model.points[0].y).toBeLessThan(HEIGHT - RANK_CHART_MARGIN.bottom)
  })

  it('a Mythic reading sits inside the Mythic row by its percentile', () => {
    const mythic = (pct: number) => ({
      atMs: 1_000,
      steps: 120,
      label: `Mythic ${pct}%`,
      mythic: true,
      mythicPercentile: pct,
      mythicPlacement: null,
    })
    expect(plottedSteps(mythic(50))).toBe(132)
    expect(plottedSteps(mythic(100))).toBe(144)
    expect(plottedSteps({ atMs: 1, steps: 120, label: 'Mythic #12', mythic: true, mythicPercentile: null, mythicPlacement: 12 })).toBe(144)
    expect(plottedSteps({ atMs: 1, steps: 30, label: 'Silver 3', mythic: false, mythicPercentile: null, mythicPlacement: null })).toBe(30)
    const model = rankChartModel(line({ points: [mythic(80), mythic(95)], gaps: [] }), WIDTH, HEIGHT)
    expect(model.points[1].y).toBeLessThan(model.points[0].y)
  })

  it("runs of the deck's gaps become bands with the deck's record", () => {
    const model = rankChartModel(
      line({
        gaps: [
          { from: 0, to: 1, kind: 'attributed', changeSteps: 6, ofDeck: true, bestOf: 'bo3' },
          { from: 1, to: 2, kind: 'attributed', changeSteps: 0, ofDeck: true, bestOf: 'bo3' },
          { from: 2, to: 3, kind: 'attributed', changeSteps: 14, ofDeck: false, bestOf: 'bo3' },
        ],
        matches: [
          { token: 'a', gap: 0, atMs: 1_500, outcome: 'win', ofDeck: true, bestOf: 'bo3', manual: false },
          { token: 'b', gap: 1, atMs: 2_500, outcome: 'loss', ofDeck: true, bestOf: 'bo3', manual: false },
          { token: 'c', gap: 2, atMs: 3_500, outcome: 'win', ofDeck: false, bestOf: 'bo3', manual: false },
        ],
      }),
      WIDTH,
      HEIGHT,
    )
    expect(model.deckRuns).toHaveLength(1)
    expect(model.deckRuns[0]).toMatchObject({ x1: model.points[0].x, x2: model.points[2].x, wins: 1, losses: 1 })
  })

  it('a single point draws no segment', () => {
    const model = rankChartModel(
      line({ points: [{ atMs: 1_000, steps: 30, label: 'Silver 3', mythic: false, mythicPercentile: null, mythicPlacement: null }], gaps: [] }),
      WIDTH,
      HEIGHT,
    )
    expect(model.segments).toEqual([])
    expect(model.points).toHaveLength(1)
  })
})

describe('climbSentence', () => {
  it('climbSentence covers climbed, dropped and none', () => {
    expect(climbSentence({ direction: 'climbed', text: '1 tier, 3 steps', mythicText: null, attributed: 2 })).toBe(
      'Climbed 1 tier, 3 steps with this deck this season',
    )
    expect(climbSentence({ direction: 'dropped', text: '1 step', mythicText: null, attributed: 1 })).toBe(
      'Dropped 1 step with this deck this season',
    )
    expect(climbSentence({ direction: 'none', text: 'no change', mythicText: null, attributed: 0 })).toBe(
      'No rank change from this deck this season',
    )
    expect(
      climbSentence({ direction: 'climbed', text: '2 tiers', mythicText: 'and 5.0% in Mythic', attributed: 3 }),
    ).toBe('Climbed 2 tiers with this deck this season and 5.0% in Mythic')
  })
})

describe('rankChartModel icons', () => {
  it('icons mark class changes, the peak and the current point', () => {
    const model = rankChartModel(line(), WIDTH, HEIGHT)
    expect(model.icons.map((icon) => icon.url)).toEqual([
      expect.stringContaining('constructed_silver_t3'),
      expect.stringContaining('constructed_gold_t4'),
    ])
    expect(model.icons[1].x).toBe(model.points[3].x)
    expect(model.icons[0].url).toContain('constructed_silver_t3')
  })

  it('a flat line has one icon at each end', () => {
    const flat = line({
      points: [
        { atMs: 1_000, steps: 30, label: 'Silver 3', mythic: false, mythicPercentile: null, mythicPlacement: null },
        { atMs: 2_000, steps: 30, label: 'Silver 3', mythic: false, mythicPercentile: null, mythicPlacement: null },
        { atMs: 3_000, steps: 30, label: 'Silver 3', mythic: false, mythicPercentile: null, mythicPlacement: null },
      ],
      gaps: [],
    })
    const model = rankChartModel(flat, WIDTH, HEIGHT)
    expect(model.icons).toHaveLength(2)
    expect(model.icons[0].x).toBe(model.points[0].x)
    expect(model.icons[1].x).toBe(model.points[2].x)
  })

  it('segments carry the gap kind of play', () => {
    const model = rankChartModel(
      line({
        gaps: [
          { from: 0, to: 1, kind: 'attributed', changeSteps: 6, ofDeck: true, bestOf: 'bo1' },
          { from: 1, to: 2, kind: 'quiet', changeSteps: 0, ofDeck: false, bestOf: 'bo3' },
          { from: 2, to: 3, kind: 'played_elsewhere', changeSteps: 14, ofDeck: false, bestOf: null },
        ],
      }),
      WIDTH,
      HEIGHT,
    )
    expect(model.segments.map((segment) => segment.bestOf)).toEqual(['bo1', 'bo3', null])
  })
})

describe('rankTooltip', () => {
  const withMatches = () =>
    line({
      points: [
        { atMs: 1_000, steps: 30, label: 'Silver 3', mythic: false, mythicPercentile: null, mythicPlacement: null },
        { atMs: 2_000, steps: 32, label: 'Silver 3', mythic: false, mythicPercentile: null, mythicPlacement: null },
        { atMs: 3_000, steps: 31, label: 'Silver 3', mythic: false, mythicPercentile: null, mythicPlacement: null },
        { atMs: 4_000, steps: 50, label: 'Gold 4', mythic: false, mythicPercentile: null, mythicPlacement: null },
      ],
      gaps: [
        { from: 0, to: 1, kind: 'attributed', changeSteps: 2, ofDeck: true, bestOf: 'bo3' },
        { from: 1, to: 2, kind: 'attributed', changeSteps: -1, ofDeck: false, bestOf: 'bo1' },
        { from: 2, to: 3, kind: 'played_elsewhere', changeSteps: 19, ofDeck: false, bestOf: null },
      ],
      matches: [
        { token: 'a', gap: 0, atMs: 1_500, outcome: 'win', ofDeck: true, bestOf: 'bo3', manual: false },
        { token: 'b', gap: 1, atMs: 2_500, outcome: 'loss', ofDeck: false, bestOf: 'bo1', manual: false },
      ],
    })

  it('the first reading has no change and no stretch', () => {
    const tip = rankTooltip(withMatches(), 0)
    expect(tip).toMatchObject({ title: 'Silver 3', change: null, stretch: null, record: { wins: 0, losses: 0, rate: null } })
    expect(tip?.iconUrl).toContain('constructed_silver_t3')
  })

  it("a reading names its match, its step change and the season's record so far", () => {
    expect(rankTooltip(withMatches(), 1)).toMatchObject({
      change: '+2 steps',
      changeDirection: 'up',
      stretch: 'Win · Bo3',
      ofDeck: true,
      record: { wins: 1, losses: 0, rate: 100 },
    })
    expect(rankTooltip(withMatches(), 2)).toMatchObject({
      change: '-1 step',
      changeDirection: 'down',
      stretch: 'Loss · Bo1',
      record: { wins: 1, losses: 1, rate: 50 },
    })
  })

  it('a class change reads as a promotion, a played elsewhere stretch says so, and the peak is marked', () => {
    expect(rankTooltip(withMatches(), 3)).toMatchObject({
      change: 'Promoted to Gold',
      stretch: 'Played elsewhere',
      peak: true,
    })
    expect(rankTooltip(withMatches(), 1)?.peak).toBe(false)
  })

  it('a Mythic move reads in percent', () => {
    const mythic = line({
      points: [
        { atMs: 1_000, steps: 120, label: 'Mythic 90%', mythic: true, mythicPercentile: 90, mythicPlacement: null },
        { atMs: 2_000, steps: 120, label: 'Mythic 90.7%', mythic: true, mythicPercentile: 90.7, mythicPlacement: null },
      ],
      gaps: [],
    })
    expect(rankTooltip(mythic, 1)).toMatchObject({ change: '+0.7%', changeDirection: 'up' })
  })
})

describe('rankRangeTooltip', () => {
  const season = () =>
    line({
      points: [
        { atMs: Date.UTC(2026, 10, 4, 12), steps: 48, label: 'Gold 4', mythic: false, mythicPercentile: null, mythicPlacement: null },
        { atMs: Date.UTC(2026, 10, 5, 12), steps: 50, label: 'Gold 4', mythic: false, mythicPercentile: null, mythicPlacement: null },
        { atMs: Date.UTC(2026, 10, 6, 12), steps: 49, label: 'Gold 4', mythic: false, mythicPercentile: null, mythicPlacement: null },
        { atMs: Date.UTC(2026, 10, 7, 12), steps: 63, label: 'Gold 2', mythic: false, mythicPercentile: null, mythicPlacement: null },
        { atMs: Date.UTC(2026, 10, 8, 12), steps: 64, label: 'Gold 2', mythic: false, mythicPercentile: null, mythicPlacement: null },
      ],
      gaps: [
        { from: 0, to: 1, kind: 'attributed', changeSteps: 2, ofDeck: true, bestOf: 'bo3' },
        { from: 1, to: 2, kind: 'attributed', changeSteps: -1, ofDeck: false, bestOf: 'bo1' },
        { from: 2, to: 3, kind: 'played_elsewhere', changeSteps: 14, ofDeck: false, bestOf: null },
        { from: 3, to: 4, kind: 'attributed', changeSteps: 1, ofDeck: true, bestOf: 'bo1' },
      ],
      matches: [
        { token: 'a', gap: 0, atMs: 1, outcome: 'win', ofDeck: true, bestOf: 'bo3', manual: false },
        { token: 'b', gap: 1, atMs: 2, outcome: 'loss', ofDeck: false, bestOf: 'bo1', manual: false },
        { token: 'c', gap: 3, atMs: 3, outcome: 'win', ofDeck: true, bestOf: 'bo1', manual: false },
      ],
    })

  it('a range past the readings has no tooltip', () => {
    expect(rankRangeTooltip(season(), { from: 2, to: 9 })).toBeNull()
  })

  it('sums the whole range', () => {
    const tip = rankRangeTooltip(season(), { from: 0, to: 4 })
    expect(tip).toMatchObject({
      from: { label: 'Gold 4' },
      to: { label: 'Gold 2' },
      change: 'Climbed 2 tiers, 4 steps',
      changeDirection: 'up',
      record: { wins: 2, losses: 1, rate: 67 },
      kinds: [
        { label: 'Bo3', wins: 1, losses: 0 },
        { label: 'Bo1', wins: 1, losses: 1 },
      ],
      deck: { wins: 2, losses: 0, rate: 100 },
      elsewhere: '1 stretch played elsewhere',
      peak: 'Gold 2',
    })
    expect(tip?.heading).toContain('5 readings')
  })

  it('counts only the stretches inside the range', () => {
    expect(rankRangeTooltip(season(), { from: 1, to: 2 })).toMatchObject({
      change: 'Dropped 1 step',
      changeDirection: 'down',
      record: { wins: 0, losses: 1, rate: 0 },
      kinds: [{ label: 'Bo1', wins: 0, losses: 1 }],
      elsewhere: null,
    })
  })

  it('reaching Mythic and moving inside it read their own way', () => {
    const mythic = line({
      points: [
        { atMs: 1, steps: 114, label: 'Diamond 1', mythic: false, mythicPercentile: null, mythicPlacement: null },
        { atMs: 2, steps: 120, label: 'Mythic 90%', mythic: true, mythicPercentile: 90, mythicPlacement: null },
        { atMs: 3, steps: 120, label: 'Mythic 92.5%', mythic: true, mythicPercentile: 92.5, mythicPlacement: null },
      ],
      gaps: [],
    })
    expect(rankRangeTooltip(mythic, { from: 0, to: 1 })?.change).toBe('Reached Mythic (+6 steps)')
    expect(rankRangeTooltip(mythic, { from: 1, to: 2 })?.change).toBe('+2.5% in Mythic')
  })
})
