<script setup lang="ts">
import { computed } from 'vue'
import type { ChartScrub } from '@/composables/useChartScrub'

/**
 * The svg side of `useChartScrub`, inside a chart's `<svg>`: the shaded
 * selection, the crosshair at the hovered point, and the transparent rect
 * over the plot that catches the pointer. A chart draws its own hover dots
 * after it.
 */
const props = withDefaults(
  defineProps<{
    scrub: ChartScrub
    /** The plot's edges in svg space. */
    plot: { left: number; top: number; right: number; bottom: number }
    /** Whether the hovered point has anything to show; false hides the crosshair (no tooltip there either). */
    crosshair?: boolean
  }>(),
  { crosshair: true },
)

const height = computed(() => Math.max(0, props.plot.bottom - props.plot.top))
const selection = computed(() => props.scrub.selection.value)
const hoveredX = computed(() => props.scrub.hoveredX.value)
</script>

<template>
  <g>
    <rect
      v-if="selection"
      :x="selection.x1"
      :y="plot.top"
      :width="selection.x2 - selection.x1"
      :height="height"
      class="chart-selection pointer-events-none"
      data-selection
    />
    <line
      v-if="crosshair && hoveredX !== null"
      :x1="hoveredX"
      :x2="hoveredX"
      :y1="plot.top"
      :y2="plot.bottom"
      class="chart-crosshair pointer-events-none"
      data-crosshair
    />
    <rect
      :x="plot.left"
      :y="plot.top"
      :width="Math.max(0, plot.right - plot.left)"
      :height="height"
      fill="transparent"
      class="cursor-crosshair"
      data-scrub
      @mousedown="scrub.onDown"
      @mousemove="scrub.onMove"
      @mouseleave="scrub.onLeave"
    />
  </g>
</template>

<style scoped>
.chart-selection {
  fill: var(--color-chart-1);
  fill-opacity: 0.14;
  stroke: var(--color-chart-1);
  stroke-opacity: 0.6;
}

.chart-crosshair {
  stroke: var(--color-muted-foreground);
  stroke-opacity: 0.5;
}
</style>
