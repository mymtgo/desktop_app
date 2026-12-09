<script setup lang="ts">
/**
 * The popover every chart shows for the hovered point or the selected range,
 * placed by `useChartScrub`'s `tooltipStyle` (passed as `style`).
 */
defineProps<{
  /** The small line on top: the day, the reading's time, the range. */
  heading?: string | null
}>()
</script>

<template>
  <div
    class="pointer-events-none absolute z-10 rounded-lg border border-border bg-popover px-3 py-2 leading-normal text-popover-foreground shadow-md"
  >
    <div v-if="heading" class="text-[11px] opacity-60">{{ heading }}</div>
    <slot />
  </div>
</template>
