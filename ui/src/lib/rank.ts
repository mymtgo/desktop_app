/**
 * The Arena rank chart's geometry (arena spec section 15): one ladder's
 * readings, one slot each, on a y axis zoomed to the tiers reached, the
 * stretch between two readings drawn by what happened in it, and the rank
 * icons where the class changes.
 */
import type { BestOfView, DeckClimbView, GapKindView, RankLineView } from '@/bindings'
import {
  changeDirection,
  countText,
  linearScale,
  linePath,
  matchesText,
  outcomeRecord,
  spanText,
  type ChangeDirection,
  type RangeRecord,
} from './charts'
import type { ChartRange } from './chartScrub'
import { MYTHIC_STEPS, rankIconName, rankIconUrl, SPARK_STEPS, STEPS_PER_CLASS } from './rankIcons'

export type RankSegment = { d: string; kind: GapKindView; ofDeck: boolean; bestOf: BestOfView | null }

/** A labelled gridline at the start of a class, or a faint one at the start of a tier. */
export type RankGridLine = { y: number; label: string | null }

/** A run of the deck's own stretches: shaded on the deck chart, with its record. */
export type RankDeckRun = { x1: number; x2: number; wins: number; losses: number }

export type RankChartModel = {
  segments: RankSegment[]
  /** Class lines (labelled) and tier lines (unlabelled) inside the zoomed range. */
  grid: RankGridLine[]
  /** Each reading, in order. */
  points: { x: number; y: number }[]
  /** A rank icon where the class changes, on the first, the peak and the last point. */
  icons: { x: number; y: number; url: string }[]
  deckRuns: RankDeckRun[]
  /** Reading numbers under the plot. */
  ticks: { x: number; label: string }[]
}

/** Room around the plot: class labels on the left, the reading numbers and dates below. */
export const RANK_CHART_MARGIN = { top: 10, right: 10, bottom: 34, left: 62 }

/** Rank icons are about 28 px square, centred on their point. */
export const RANK_ICON_SIZE = 28

/**
 * How far the readings sit inside the plot's left and right edges: a rank
 * icon on the first reading clears the class labels left of the plot.
 */
export const RANK_POINT_INSET = RANK_ICON_SIZE / 2 + 2

const STEPS_PER_TIER = 6
/** The classes from Bronze up, in ladder order; Bronze starts at 0 steps. */
const CLASSES = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Mythic']
/** The top of the ladder: one class of room above Mythic's start, where the percentile sits. */
const Y_TOP = MYTHIC_STEPS + STEPS_PER_CLASS
/** The y axis bottom: the constructed ladder starts at Spark (negative steps), limited at Bronze. */
function yBottom(ladder: RankLineView['ladder']): number {
  return ladder === 'constructed' ? -SPARK_STEPS : 0
}

/**
 * Where a reading sits on the y axis: its steps, or inside the Mythic row by
 * its percentile, so a Mythic climb still moves. A placement (`Mythic #12`)
 * sits at the top of the row.
 */
export function plottedSteps(point: RankLineView['points'][number]): number {
  if (!point.mythic && point.steps < MYTHIC_STEPS) return point.steps
  if (point.mythicPercentile !== null) return MYTHIC_STEPS + (Math.min(100, point.mythicPercentile) / 100) * STEPS_PER_CLASS
  if (point.mythicPlacement !== null) return Y_TOP
  return MYTHIC_STEPS
}

/**
 * The y range: the readings' lowest and highest, out to whole tiers with a
 * tier of room either side, at least one class tall, inside the ladder.
 */
function yRange(line: RankLineView, values: number[]): [number, number] {
  const floor = yBottom(line.ladder)
  let low = Math.floor(Math.min(...values) / STEPS_PER_TIER) * STEPS_PER_TIER - STEPS_PER_TIER
  let high = Math.ceil(Math.max(...values) / STEPS_PER_TIER) * STEPS_PER_TIER + STEPS_PER_TIER
  if (high - low < STEPS_PER_CLASS) {
    const middle = (low + high) / 2
    low = middle - STEPS_PER_CLASS / 2
    high = middle + STEPS_PER_CLASS / 2
  }
  return [Math.max(floor, low), Math.min(Y_TOP, high)]
}

/** The class lines (labelled) and tier lines inside `[low, high]`. */
function gridLines(line: RankLineView, low: number, high: number, y: (steps: number) => number): RankGridLine[] {
  const lines: RankGridLine[] = []
  if (line.ladder === 'constructed' && low <= -SPARK_STEPS) lines.push({ y: y(-SPARK_STEPS), label: 'Spark' })
  for (let steps = Math.max(0, Math.ceil(low / STEPS_PER_TIER) * STEPS_PER_TIER); steps <= Math.min(high, MYTHIC_STEPS); steps += STEPS_PER_TIER) {
    const isClass = steps % STEPS_PER_CLASS === 0
    lines.push({ y: y(steps), label: isClass ? CLASSES[steps / STEPS_PER_CLASS] : null })
  }
  return lines
}

/**
 * The chart for a `width` by `height` box. Each reading takes one slot on
 * the x axis, in order, so a busy day and a quiet week are as wide as
 * their matches. The y axis is zoomed to the tiers the season reached.
 */
export function rankChartModel(line: RankLineView, width: number, height: number): RankChartModel {
  const left = RANK_CHART_MARGIN.left
  const right = Math.max(left + 1, width - RANK_CHART_MARGIN.right)
  const top = RANK_CHART_MARGIN.top
  const bottom = Math.max(top + 1, height - RANK_CHART_MARGIN.bottom)

  const count = line.points.length
  const firstX = Math.min(left + RANK_POINT_INSET, right)
  const lastX = Math.max(firstX, right - RANK_POINT_INSET)
  const x = linearScale([0, Math.max(1, count - 1)], [firstX, lastX])

  const values = line.points.map(plottedSteps)
  const [low, high] = values.length > 0 ? yRange(line, values) : [yBottom(line.ladder), Y_TOP]
  const y = linearScale([low, high], [bottom, top])

  const points = line.points.map((_, index) => ({
    x: x(index),
    y: y(Math.max(low, Math.min(values[index], high))),
  }))

  const segments: RankSegment[] = []
  for (const gap of line.gaps) {
    const from = points[gap.from]
    const to = points[gap.to]
    if (!from || !to) continue
    segments.push({ d: linePath([from, to]), kind: gap.kind, ofDeck: gap.ofDeck, bestOf: gap.bestOf })
  }

  return {
    segments,
    grid: gridLines(line, low, high, y),
    points,
    icons: rankIcons(line, points),
    deckRuns: deckRuns(line, points),
    ticks: readingTicks(count, x),
  }
}

/** Runs of the deck's own gaps in a row, with the deck's record in them. */
function deckRuns(line: RankLineView, points: { x: number }[]): RankDeckRun[] {
  const runs: { from: number; to: number; gaps: Set<number> }[] = []
  line.gaps.forEach((gap, index) => {
    if (!gap.ofDeck) return
    const last = runs[runs.length - 1]
    if (last && last.to === gap.from) {
      last.to = gap.to
      last.gaps.add(index)
    } else {
      runs.push({ from: gap.from, to: gap.to, gaps: new Set([index]) })
    }
  })
  return runs
    .filter((run) => points[run.from] && points[run.to])
    .map((run) => {
      const inRun = line.matches.filter((match) => match.ofDeck && match.gap !== null && run.gaps.has(match.gap))
      return {
        x1: points[run.from].x,
        x2: points[run.to].x,
        wins: inRun.filter((match) => match.outcome === 'win').length,
        losses: inRun.filter((match) => match.outcome === 'loss').length,
      }
    })
}

/** About six evenly spaced reading numbers, on round numbers. */
function readingTicks(count: number, x: (index: number) => number): RankChartModel['ticks'] {
  if (count < 2) return []
  const rough = (count - 1) / 6
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((candidate) => candidate >= rough) ?? 1000
  const ticks: RankChartModel['ticks'] = []
  for (let index = step; index < count; index += step) ticks.push({ x: x(index), label: String(index) })
  return ticks
}

/** Where the class differs from the previous reading, the first, the peak and the last. */
function rankIcons(line: RankLineView, points: { x: number; y: number }[]): RankChartModel['icons'] {
  const chosen = new Set<number>()
  let peak = 0
  const classOf = (steps: number) => rankIconName(line.ladder, steps).replace(/_t\d$/, '')
  line.points.forEach((point, index) => {
    const previous = line.points[index - 1]
    if (!previous || classOf(previous.steps) !== classOf(point.steps)) chosen.add(index)
    if (plottedSteps(point) > plottedSteps(line.points[peak])) peak = index
  })
  if (line.points.length > 0) {
    chosen.add(peak)
    chosen.add(line.points.length - 1)
  }
  return [...chosen]
    .sort((a, b) => a - b)
    .map((index) => ({
      x: points[index].x,
      y: points[index].y,
      url: rankIconUrl(line.ladder, line.points[index].steps),
    }))
}

/** What the tooltip on one reading says. */
export type RankTooltip = {
  /** When the reading was taken. */
  heading: string
  /** The rank (`Diamond 4`, `Mythic 94.6%`) and its icon. */
  title: string
  iconUrl: string
  /** The move from the previous reading: `+2 steps`, `Promoted to Diamond`; null on the first. */
  change: string | null
  changeDirection: ChangeDirection
  /** What happened in the stretch ending here: `Win · Bo3`, `Played elsewhere`. */
  stretch: string | null
  ofDeck: boolean
  /** The season's tracked record up to and including this reading. */
  record: RangeRecord
  peak: boolean
}

const READING_TIME = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const RANGE_DAY = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })

function signed(value: number, text: string): string {
  return `${value > 0 ? '+' : ''}${text}`
}

function className(ladder: RankLineView['ladder'], steps: number): string {
  if (steps >= MYTHIC_STEPS) return 'Mythic'
  if (steps < 0) return 'Spark'
  return CLASSES[Math.floor(steps / STEPS_PER_CLASS)] ?? (ladder === 'limited' ? 'Bronze' : 'Spark')
}

/** A move inside Mythic in percent (`+0.7%`), or null when it is too small to show. */
function mythicMove(before: number, after: number): string | null {
  const delta = ((after - before) / STEPS_PER_CLASS) * 100
  return Math.abs(delta) < 0.05 ? null : signed(delta, `${delta.toFixed(1)}%`)
}

/** The record of the matches counted in the gaps `inGap` accepts, and only those `keep` accepts. */
function gapRecord(
  line: RankLineView,
  inGap: (gap: number) => boolean,
  keep: (match: RankLineView['matches'][number]) => boolean = () => true,
): RangeRecord {
  return outcomeRecord(
    line.matches.filter((match) => match.gap !== null && inGap(match.gap) && keep(match)).map((match) => match.outcome),
  )
}

function changeText(line: RankLineView, index: number): Pick<RankTooltip, 'change' | 'changeDirection'> {
  const previous = line.points[index - 1]
  const point = line.points[index]
  if (!previous) return { change: null, changeDirection: 'none' }
  const direction = changeDirection(plottedSteps(previous), plottedSteps(point))
  const fromClass = className(line.ladder, previous.steps)
  const toClass = className(line.ladder, point.steps)
  if (fromClass !== toClass) {
    return { change: `${direction === 'down' ? 'Demoted' : 'Promoted'} to ${toClass}`, changeDirection: direction }
  }
  if (toClass === 'Mythic') {
    const move = mythicMove(plottedSteps(previous), plottedSteps(point))
    return move ? { change: move, changeDirection: direction } : { change: 'No change', changeDirection: 'none' }
  }
  const steps = point.steps - previous.steps
  return { change: steps === 0 ? 'No change' : signed(steps, countText(steps, 'step', 'steps')), changeDirection: direction }
}

function stretchText(line: RankLineView, index: number): Pick<RankTooltip, 'stretch' | 'ofDeck'> {
  const gapIndex = line.gaps.findIndex((gap) => gap.to === index)
  const gap = line.gaps[gapIndex]
  if (!gap) return { stretch: null, ofDeck: false }
  if (gap.kind === 'played_elsewhere') return { stretch: 'Played elsewhere', ofDeck: false }
  const matches = line.matches.filter((match) => match.gap === gapIndex)
  if (matches.length === 0) return { stretch: gap.kind === 'quiet' ? 'No match played' : null, ofDeck: false }
  if (matches.length > 1) return { stretch: matchesText(matches.length), ofDeck: matches.some((match) => match.ofDeck) }
  const match = matches[0]
  const outcome = { win: 'Win', loss: 'Loss', draw: 'Draw' }[match.outcome] ?? 'Unknown result'
  const kind = match.bestOf ? ` · ${match.bestOf === 'bo3' ? 'Bo3' : 'Bo1'}` : ''
  return { stretch: `${outcome}${kind}`, ofDeck: match.ofDeck }
}

/** The first reading at the highest point of `from` to `to`, both included. */
function peakIndex(line: RankLineView, from: number, to: number): number {
  let peak = from
  for (let index = from; index <= to; index += 1) {
    if (plottedSteps(line.points[index]) > plottedSteps(line.points[peak])) peak = index
  }
  return peak
}

/** The tooltip for the reading at `index`. */
export function rankTooltip(line: RankLineView, index: number): RankTooltip | null {
  const point = line.points[index]
  if (!point) return null
  return {
    heading: READING_TIME.format(new Date(point.atMs)),
    title: point.label,
    iconUrl: rankIconUrl(line.ladder, point.steps),
    ...changeText(line, index),
    ...stretchText(line, index),
    record: gapRecord(line, (gap) => (line.gaps[gap]?.to ?? Infinity) <= index),
    peak: line.points.length > 1 && peakIndex(line, 0, line.points.length - 1) === index,
  }
}

/** What the tooltip says for a dragged range of readings. */
export type RankRangeTooltip = {
  heading: string
  from: { label: string; iconUrl: string }
  to: { label: string; iconUrl: string }
  change: string
  changeDirection: ChangeDirection
  record: RangeRecord
  /** Bo3 and Bo1 records in the range, only the kinds played. */
  kinds: (RangeRecord & { label: string })[]
  /** The deck's own record in the range (for the deck chart). */
  deck: RangeRecord
  /** `2 stretches played elsewhere`; null when there are none. */
  elsewhere: string | null
  peak: string
}

/** The net move from one reading to another. */
function rangeChange(line: RankLineView, from: number, to: number): Pick<RankRangeTooltip, 'change' | 'changeDirection'> {
  const a = line.points[from]
  const b = line.points[to]
  const direction = changeDirection(plottedSteps(a), plottedSteps(b))
  if (a.steps >= MYTHIC_STEPS && b.steps >= MYTHIC_STEPS) {
    const move = mythicMove(plottedSteps(a), plottedSteps(b))
    return { change: move ? `${move} in Mythic` : 'No change', changeDirection: direction }
  }
  if (b.steps >= MYTHIC_STEPS) {
    return { change: `Reached Mythic (+${countText(MYTHIC_STEPS - a.steps, 'step', 'steps')})`, changeDirection: direction }
  }
  const steps = b.steps - a.steps
  if (steps === 0) return { change: 'No change', changeDirection: direction }
  const tiers = Math.trunc(steps / STEPS_PER_TIER)
  const rest = steps - tiers * STEPS_PER_TIER
  const parts: string[] = []
  if (tiers !== 0) parts.push(countText(Math.abs(tiers), 'tier', 'tiers'))
  if (rest !== 0) parts.push(countText(Math.abs(rest), 'step', 'steps'))
  return { change: `${steps > 0 ? 'Climbed' : 'Dropped'} ${parts.join(', ')}`, changeDirection: direction }
}

/** The tooltip for the readings from `range.from` to `range.to`. */
export function rankRangeTooltip(line: RankLineView, range: ChartRange): RankRangeTooltip | null {
  const { from, to } = range
  const a = line.points[from]
  const b = line.points[to]
  if (!a || !b) return null
  const gapIndexes = new Set<number>()
  line.gaps.forEach((gap, index) => {
    if (gap.from >= from && gap.to <= to) gapIndexes.add(index)
  })
  const inRange = (gap: number) => gapIndexes.has(gap)
  const kinds: RankRangeTooltip['kinds'] = []
  for (const [kind, label] of [
    ['bo3', 'Bo3'],
    ['bo1', 'Bo1'],
  ] as const) {
    const record = gapRecord(line, inRange, (match) => match.bestOf === kind)
    if (record.rate !== null) kinds.push({ ...record, label })
  }
  const elsewhere = [...gapIndexes].filter((index) => line.gaps[index].kind === 'played_elsewhere').length
  return {
    heading: `${spanText(RANGE_DAY.format(new Date(a.atMs)), RANGE_DAY.format(new Date(b.atMs)))} · ${countText(to - from + 1, 'reading', 'readings')}`,
    from: { label: a.label, iconUrl: rankIconUrl(line.ladder, a.steps) },
    to: { label: b.label, iconUrl: rankIconUrl(line.ladder, b.steps) },
    ...rangeChange(line, from, to),
    record: gapRecord(line, inRange),
    kinds,
    deck: gapRecord(line, inRange, (match) => match.ofDeck),
    elsewhere: elsewhere > 0 ? `${countText(elsewhere, 'stretch', 'stretches')} played elsewhere` : null,
    peak: line.points[peakIndex(line, from, to)].label,
  }
}

/** The deck rank card's sentence. */
export function climbSentence(climb: DeckClimbView): string {
  let sentence = 'No rank change from this deck this season'
  if (climb.direction === 'climbed') sentence = `Climbed ${climb.text} with this deck this season`
  if (climb.direction === 'dropped') sentence = `Dropped ${climb.text} with this deck this season`
  return climb.mythicText ? `${sentence} ${climb.mythicText}` : sentence
}
