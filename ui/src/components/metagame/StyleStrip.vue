<script setup lang="ts">
import type { StyleShareView } from '@/bindings'
import { Card } from '@/components/ui/card'
import { signedPoints, styleBackground } from '@/lib/styles'

/**
 * The player's opponents by deck style, one compact cell per style in a
 * single row (as the Matchups pages' record by style): the style, its share
 * of matches, and the change in points against the previous window with the
 * match count. With fewer than two styles (one cell says nothing, as a
 * commander format's lone Unclassified), nothing shows.
 */
defineProps<{ styles: StyleShareView[] }>()

/** Green for a style played more, red for less, grey for even; judged on the rounded value. */
function changeTone(change: number | null): string {
  const rounded = change === null ? 0 : Math.round(change * 10) / 10
  if (rounded === 0) return 'text-muted-foreground'
  return rounded > 0 ? 'text-success' : 'text-destructive'
}

function matchesText(matches: number): string {
  return `${matches.toLocaleString('en-GB')} ${matches === 1 ? 'match' : 'matches'}`
}
</script>

<template>
  <Card v-if="styles.length > 1" class="gap-0 overflow-hidden p-0">
    <ul class="flex flex-wrap divide-x divide-border" aria-label="Your opponents by deck style">
      <li
        v-for="entry in styles"
        :key="entry.key ?? 'unclassified'"
        data-cell
        class="flex min-w-28 flex-1 flex-col gap-0.5 px-3 py-2"
        :title="`${entry.label}: ${matchesText(entry.matches)}`"
      >
        <span class="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span class="size-2 shrink-0 rounded-full" :class="styleBackground(entry.key)" aria-hidden="true" />
          <span class="truncate">{{ entry.label }}</span>
        </span>
        <span class="text-base font-semibold tabular-nums">{{ entry.share === null ? '-' : `${entry.share.toFixed(1)}%` }}</span>
        <span class="text-xs text-muted-foreground tabular-nums">
          <template v-if="entry.change !== null">
            <span :class="changeTone(entry.change)">{{ signedPoints(entry.change) }}</span
            ><span class="sr-only"> points on the previous window</span> ·
          </template>
          {{ matchesText(entry.matches) }}
        </span>
      </li>
    </ul>
  </Card>
</template>
