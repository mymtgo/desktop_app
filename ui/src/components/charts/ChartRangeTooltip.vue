<script setup lang="ts">
import { deckRecord, type ChartRangeSummary } from '@/lib/charts'
import ChartTooltip from './ChartTooltip.vue'
import ChartTooltipDecks from './ChartTooltipDecks.vue'
import ChartTooltipRow from './ChartTooltipRow.vue'

/**
 * The tooltip for a dragged range (`chartRangeSummary`, `trendRangeSummary`):
 * the win rate and record over the range, the trend going in and after it,
 * and the decks played.
 */
withDefaults(
  defineProps<{
    summary: ChartRangeSummary
    /** What the trend row is called. */
    trendLabel?: string
  }>(),
  { trendLabel: 'Trend' },
)
</script>

<template>
  <ChartTooltip :heading="summary.heading" class="min-w-44" data-range-tooltip>
    <div class="text-sm font-semibold">
      {{ summary.record.rate !== null ? `${summary.record.rate}% win rate` : 'No matches' }}
    </div>
    <div v-if="summary.record.rate !== null" class="text-xs opacity-80">{{ deckRecord(summary.record) }}</div>
    <ChartTooltipRow v-if="summary.trend" :label="trendLabel" class="mt-1.5" :move="summary.trend" />
    <ChartTooltipDecks :decks="summary.decks" />
  </ChartTooltip>
</template>
