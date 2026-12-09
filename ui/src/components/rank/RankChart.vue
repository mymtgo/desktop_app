<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import { computed, ref } from 'vue'
import type { RankLineView } from '@/bindings'
import ChartScrubLayer from '@/components/charts/ChartScrubLayer.vue'
import ChartTooltip from '@/components/charts/ChartTooltip.vue'
import ChartTooltipRow from '@/components/charts/ChartTooltipRow.vue'
import { useChartScrub } from '@/composables/useChartScrub'
import { changeTextClass, dayTickLabel, deckRecord } from '@/lib/charts'
import {
  RANK_CHART_MARGIN,
  RANK_ICON_SIZE,
  rankChartModel,
  rankRangeTooltip,
  rankTooltip,
  type RankSegment,
} from '@/lib/rank'
import { utcMsToDay } from '@/lib/timeframes'

/**
 * One Arena ladder's season (arena spec section 15): the readings joined by a
 * line, one slot per reading, a played elsewhere stretch dashed and muted, the
 * deck's own stretches in the accent colour on a shaded band (`highlightDeck`,
 * Bo1 thinner), Bo3 and Bo1 stretches in two theme chart colours otherwise,
 * and Arena's rank icon where the class changes (and at the peak and the
 * current reading). The y axis is zoomed to the tiers reached: class lines
 * labelled, tier lines faint. Hovering shows a reading; dragging sums up the
 * readings between.
 */
const props = withDefaults(defineProps<{ line: RankLineView; highlightDeck?: boolean; height?: number }>(), {
  height: 176,
})

/** The chart's height: the dashboards give it more room under their main charts. */
const HEIGHT = computed(() => props.height)
const ICON_SIZE = RANK_ICON_SIZE
/** Before the box is measured (and in tests). */
const FALLBACK_WIDTH = 360

const container = ref<HTMLElement>()
const { width: measured } = useElementSize(container)
const width = computed(() => (measured.value > 0 ? measured.value : FALLBACK_WIDTH))

const model = computed(() => rankChartModel(props.line, width.value, HEIGHT.value))
const left = RANK_CHART_MARGIN.left
const right = computed(() => width.value - RANK_CHART_MARGIN.right)
const bottom = computed(() => HEIGHT.value - RANK_CHART_MARGIN.bottom)

const ladderName = computed(() => (props.line.ladder === 'limited' ? 'Limited' : 'Constructed'))
const ariaLabel = computed(() =>
  props.line.current
    ? `${ladderName.value} rank this season, now ${props.line.current}`
    : `${ladderName.value} rank this season, no reading yet`,
)

/** The first and last reading's day under the plot. */
const dates = computed(() => {
  const points = props.line.points
  const label = (ms: number | undefined) => (ms === undefined ? '' : dayTickLabel(utcMsToDay(ms)))
  return { start: label(points[0]?.atMs), end: label(points[points.length - 1]?.atMs) }
})

// ---- Hover and range ------------------------------------------------------------

const plot = computed(() => ({ left, top: RANK_CHART_MARGIN.top, right: right.value, bottom: bottom.value }))
const scrub = useChartScrub({
  xs: computed(() => model.value.points.map((point) => point.x)),
  width,
  top: RANK_CHART_MARGIN.top,
  // Another season or deck: the old range means nothing on the new line.
  resetOn: [() => props.line],
})
const { hovered, hoveredX, range, tooltipStyle } = scrub

const hoveredY = computed(() => (hovered.value === null ? null : (model.value.points[hovered.value]?.y ?? null)))
const tooltip = computed(() => (hovered.value === null ? null : rankTooltip(props.line, hovered.value)))
const rangeTip = computed(() => (range.value ? rankRangeTooltip(props.line, range.value) : null))

const hasDeckStretch = computed(() => props.highlightDeck && model.value.segments.some((segment) => segment.ofDeck))
const hasElsewhere = computed(() => model.value.segments.some((segment) => segment.kind === 'played_elsewhere'))

const hasBo3 = computed(() => !props.highlightDeck && model.value.segments.some((s) => isKind(s, 'bo3')))
const hasBo1 = computed(() => !props.highlightDeck && model.value.segments.some((s) => isKind(s, 'bo1')))

function isKind(segment: RankSegment, kind: 'bo1' | 'bo3'): boolean {
  return segment.kind !== 'played_elsewhere' && segment.bestOf === kind
}

/** Bo1 stretches on the deck chart are drawn thinner than Bo3. */
function segmentWidth(segment: RankSegment): number {
  return props.highlightDeck && segment.bestOf === 'bo1' ? 1.25 : 2
}

function segmentClass(segment: RankSegment): string {
  if (segment.kind === 'played_elsewhere') return 'stroke-muted-foreground/60'
  if (props.highlightDeck) return segment.ofDeck ? 'stroke-primary' : 'stroke-foreground/60'
  if (segment.bestOf === 'bo3') return 'rank-bo3 stroke-chart-1'
  if (segment.bestOf === 'bo1') return 'rank-bo1 stroke-chart-3'
  return 'stroke-foreground/60'
}
</script>

<template>
  <div>
    <div ref="container" class="relative w-full" :style="{ height: `${HEIGHT}px` }">
      <svg :width="width" :height="HEIGHT" role="img" :aria-label="ariaLabel" class="block overflow-visible text-[10px]">
        <g v-if="highlightDeck">
          <rect
            v-for="(run, index) in model.deckRuns"
            :key="`r${index}`"
            :x="run.x1"
            :y="RANK_CHART_MARGIN.top"
            :width="Math.max(2, run.x2 - run.x1)"
            :height="bottom - RANK_CHART_MARGIN.top"
            class="rank-deck-run"
          />
        </g>
        <g v-for="(grid, index) in model.grid" :key="`g${index}`">
          <line :x1="left" :x2="right" :y1="grid.y" :y2="grid.y" :class="grid.label ? 'rank-grid' : 'rank-grid-tier'" />
          <text
            v-if="grid.label"
            :x="left - 6"
            :y="grid.y"
            text-anchor="end"
            dominant-baseline="middle"
            class="fill-muted-foreground"
          >
            {{ grid.label }}
          </text>
        </g>
        <text
          v-for="tick in model.ticks"
          :key="`t${tick.label}`"
          :x="tick.x"
          :y="bottom + 12"
          text-anchor="middle"
          class="fill-muted-foreground/70"
        >
          {{ tick.label }}
        </text>
        <text :x="left" :y="bottom + 28" class="fill-muted-foreground">{{ dates.start }}</text>
        <text :x="right" :y="bottom + 28" text-anchor="end" class="fill-muted-foreground">{{ dates.end }}</text>

        <g v-for="(segment, index) in model.segments" :key="`s${index}`">
          <path
            v-if="segment.kind === 'played_elsewhere'"
            :d="segment.d"
            fill="none"
            :stroke-width="segmentWidth(segment)"
            stroke-dasharray="4 3"
            stroke-linecap="round"
            :class="segmentClass(segment)"
          />
          <path
            v-else
            :d="segment.d"
            fill="none"
            :stroke-width="segmentWidth(segment)"
            stroke-linecap="round"
            :class="segmentClass(segment)"
          />
        </g>

        <image
          v-for="(icon, index) in model.icons"
          :key="`i${index}`"
          :href="icon.url"
          :x="icon.x - ICON_SIZE / 2"
          :y="icon.y - ICON_SIZE / 2"
          :width="ICON_SIZE"
          :height="ICON_SIZE"
          preserveAspectRatio="xMidYMid meet"
        />

        <ChartScrubLayer :scrub="scrub" :plot="plot" />
        <circle v-if="hoveredX !== null && hoveredY !== null" :cx="hoveredX" :cy="hoveredY" r="4" class="pointer-events-none fill-foreground" />
      </svg>

      <ChartTooltip v-if="rangeTip" :heading="rangeTip.heading" class="min-w-52" :style="tooltipStyle" data-rank-range-tooltip>
        <div class="flex items-center gap-1.5 text-sm font-semibold">
          <img v-if="rangeTip.from.iconUrl" :src="rangeTip.from.iconUrl" alt="" class="h-6 w-auto" />
          <span>{{ rangeTip.from.label }}</span>
          <span class="opacity-50">→</span>
          <img v-if="rangeTip.to.iconUrl" :src="rangeTip.to.iconUrl" alt="" class="h-6 w-auto" />
          <span>{{ rangeTip.to.label }}</span>
        </div>
        <div class="text-xs font-medium" :class="changeTextClass(rangeTip.changeDirection)">{{ rangeTip.change }}</div>
        <ChartTooltipRow
          v-if="rangeTip.record.rate !== null"
          label="Record"
          label-class="opacity-80"
          class="mt-1.5"
          :record="deckRecord(rangeTip.record)"
          :rate="rangeTip.record.rate"
        />
        <ChartTooltipRow v-for="kind in rangeTip.kinds" :key="kind.label" :label="kind.label" label-class="opacity-80" :record="deckRecord(kind)" />
        <ChartTooltipRow
          v-if="highlightDeck && rangeTip.deck.rate !== null"
          label="This deck"
          label-class="text-primary"
          :record="deckRecord(rangeTip.deck)"
          :rate="rangeTip.deck.rate"
        />
        <ChartTooltipRow label="Peak" label-class="opacity-80" divider>
          <span class="font-medium">{{ rangeTip.peak }}</span>
        </ChartTooltipRow>
        <div v-if="rangeTip.elsewhere" class="text-[11px] opacity-60">{{ rangeTip.elsewhere }}</div>
      </ChartTooltip>

      <ChartTooltip v-else-if="tooltip" :heading="tooltip.heading" class="min-w-44" :style="tooltipStyle" data-rank-tooltip>
        <div class="flex items-center gap-2">
          <img v-if="tooltip.iconUrl" :src="tooltip.iconUrl" alt="" class="h-7 w-auto" />
          <span class="text-sm font-semibold">{{ tooltip.title }}</span>
          <span v-if="tooltip.peak" class="rounded bg-primary/15 px-1.5 text-[10px] font-medium text-primary">Peak</span>
        </div>
        <div v-if="tooltip.change" class="text-xs font-medium" :class="changeTextClass(tooltip.changeDirection)">{{ tooltip.change }}</div>
        <ChartTooltipRow v-if="tooltip.stretch" :label="tooltip.stretch" class="mt-1.5">
          <span v-if="highlightDeck && tooltip.ofDeck" class="shrink-0 text-primary">This deck</span>
        </ChartTooltipRow>
        <ChartTooltipRow
          v-if="tooltip.record.rate !== null"
          label="Season so far"
          label-class="opacity-80"
          divider
          :record="deckRecord(tooltip.record)"
          :rate="tooltip.record.rate"
        />
      </ChartTooltip>
    </div>

    <div v-if="hasDeckStretch || hasBo3 || hasBo1 || hasElsewhere" class="mt-1 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
      <span v-if="hasDeckStretch" class="flex items-center gap-1.5">
        <span class="inline-block h-0.5 w-3 bg-primary" />
        This deck
      </span>
      <span v-if="hasBo3" class="flex items-center gap-1.5">
        <span class="inline-block h-0.5 w-3 bg-chart-1" />
        Bo3
      </span>
      <span v-if="hasBo1" class="flex items-center gap-1.5">
        <span class="inline-block h-0.5 w-3 bg-chart-3" />
        Bo1
      </span>
      <span v-if="hasElsewhere" class="flex items-center gap-1.5">
        <span class="rank-legend-dash inline-block h-0 w-3" />
        Played elsewhere
      </span>
    </div>
  </div>
</template>

<style scoped>
.rank-grid {
  stroke: var(--color-border);
  stroke-dasharray: 4 4;
  stroke-opacity: 0.6;
}

.rank-grid-tier {
  stroke: var(--color-border);
  stroke-opacity: 0.25;
}

.rank-deck-run {
  fill: var(--color-primary);
  fill-opacity: 0.08;
}

.rank-legend-dash {
  border-top: 2px dashed var(--color-muted-foreground);
}
</style>
