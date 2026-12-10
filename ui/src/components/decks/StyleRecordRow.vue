<script setup lang="ts">
import { computed } from 'vue'
import type { RecordView, StyleRecordView } from '@/bindings'
import MatchRecord from '@/components/decks/MatchRecord.vue'
import WinRateBar from '@/components/decks/WinRateBar.vue'
import { styleBackground } from '@/lib/styles'

/**
 * One opponent style's row, laid out like a Your colours row: a colour dot,
 * the label and match count, the record, and the win rate bar, for the
 * dashboard card.
 */
const props = defineProps<{ row: StyleRecordView }>()

const record = computed<RecordView>(() => ({
  wins: props.row.wins,
  losses: props.row.losses,
  draws: props.row.draws,
  total: props.row.matches,
  winRate: props.row.winRate,
  label: props.row.record,
}))
</script>

<template>
  <li class="grid grid-cols-[minmax(0,1fr)_6rem_10rem] items-center gap-3 px-2 py-1.5 text-sm">
    <span class="flex min-w-0 items-center gap-2">
      <span class="size-2.5 shrink-0 rounded-full" :class="styleBackground(row.key)" aria-hidden="true" />
      <span class="flex min-w-0 flex-col">
        <span class="truncate font-medium">{{ row.label }}</span>
        <span class="truncate text-xs text-muted-foreground">{{ row.matches }} {{ row.matches === 1 ? 'match' : 'matches' }}</span>
      </span>
    </span>
    <MatchRecord :record="record" />
    <WinRateBar :winrate="row.winRate" size="sm" />
  </li>
</template>
