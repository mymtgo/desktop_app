<script setup lang="ts">
import type { StyleRecordView } from '@/bindings'
import { Card } from '@/components/ui/card'
import { winRateTextClass } from '@/lib/matchups'
import { styleBackground } from '@/lib/styles'

/**
 * A deck's record against each opponent style, one compact cell per style in
 * a single row above the per-archetype spread: the style, its win rate, and
 * the record with the match count. The backend leaves the list empty when
 * too few styles have matches, so an empty list shows nothing.
 */
defineProps<{ styles: StyleRecordView[] }>()
</script>

<template>
  <Card v-if="styles.length" class="gap-0 overflow-hidden p-0">
    <ul class="flex flex-wrap divide-x divide-border" aria-label="Against each style">
      <li
        v-for="row in styles"
        :key="row.key ?? 'unclassified'"
        class="flex min-w-28 flex-1 flex-col gap-0.5 px-3 py-2"
        :title="`Against ${row.label}: ${row.matches} ${row.matches === 1 ? 'match' : 'matches'}`"
      >
        <span class="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span class="size-2 shrink-0 rounded-full" :class="styleBackground(row.key)" aria-hidden="true" />
          <span class="truncate">{{ row.label }}</span>
        </span>
        <span class="text-base font-semibold tabular-nums" :class="winRateTextClass(row.winRate)">{{ row.winRate }}%</span>
        <span class="text-xs text-muted-foreground tabular-nums">
          {{ row.record }} · {{ row.matches }} {{ row.matches === 1 ? 'match' : 'matches' }}
        </span>
      </li>
    </ul>
  </Card>
</template>
