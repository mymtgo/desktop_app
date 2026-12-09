<script setup lang="ts">
import { changeTextClass, type RateMove } from '@/lib/charts'
import { winRateTextClass } from '@/lib/matchups'

/**
 * One line of a chart tooltip: a label on the left and its value on the
 * right. The value is a record with its win rate (`record`, `rate`), a win
 * rate's move across a range (`move`), or the default slot.
 */
defineProps<{
  label: string
  labelClass?: string
  /** `3-1`, shown before the rate. */
  record?: string
  /** A win rate, coloured above or below 50. */
  rate?: number | null
  /** `52% → 58%` and its change, coloured by direction. */
  move?: RateMove | null
  /** A line above the row, between groups. */
  divider?: boolean
}>()
</script>

<template>
  <div
    class="flex items-baseline justify-between gap-3 text-xs"
    :class="{ 'mt-1.5 border-t border-border pt-1.5': divider }"
  >
    <span class="min-w-0 truncate" :class="labelClass">{{ label }}</span>
    <slot>
      <span class="flex shrink-0 items-baseline gap-2">
        <span v-if="record" class="opacity-80">{{ record }}</span>
        <template v-if="move">
          <span class="font-semibold">{{ move.text }}</span>
          <span v-if="move.change" :class="changeTextClass(move.direction)">{{ move.change }}</span>
        </template>
        <span
          v-if="rate !== undefined && rate !== null"
          class="w-9 text-right font-semibold tabular-nums"
          :class="winRateTextClass(rate)"
        >
          {{ rate }}%
        </span>
      </span>
    </slot>
  </div>
</template>
