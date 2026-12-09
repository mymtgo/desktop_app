<script setup lang="ts">
import { computed } from 'vue'
import { deckRecord, tooltipDecks, type DeckRow } from '@/lib/charts'
import ChartTooltipRow from './ChartTooltipRow.vue'

/** The decks a chart tooltip lists: the most played few and "+N more" (`tooltipDecks`), under a line. */
const props = defineProps<{ decks: DeckRow[] }>()

const lines = computed(() => {
  const { rows, more } = tooltipDecks(props.decks)
  return more ? [...rows, more] : rows
})
</script>

<template>
  <div v-if="lines.length" class="mt-2 border-t border-border pt-2">
    <ChartTooltipRow
      v-for="deck in lines"
      :key="deck.key"
      :label="deck.name"
      :label-class="deck.key === 'more' ? 'max-w-32 opacity-60' : 'max-w-32'"
      :record="deckRecord(deck)"
      :rate="deck.rate"
    />
  </div>
</template>
