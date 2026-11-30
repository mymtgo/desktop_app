<script setup lang="ts">
import { computed } from 'vue'
import CardImage from '@/components/CardImage.vue'
import { Card } from '@/components/ui/card'
import type { CardView } from '@/lib/wrapped/copy'
import type { BannedCard } from '@/lib/wrapped/magicYear'

/**
 * The year's banned and restricted cards, as the cards themselves: one
 * tile per ban with its format under it, grouped under month headings,
 * newest first. The month groups flow side by side on a seven-slot row
 * (the group gap equals the tile gap, so slots line up). The list comes
 * from `bannedCards`.
 */
const props = defineProps<{ view: CardView }>()

const cards = computed(() => (props.view.visual?.kind === 'banned' ? props.view.visual.cards : []))

function month(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })
}

/** The bans by month, newest first (`bannedCards` is already in that order). */
const months = computed(() => {
  const out: { month: string; cards: BannedCard[] }[] = []
  for (const card of cards.value) {
    const name = month(card.date)
    const last = out[out.length - 1]
    if (last && last.month === name) last.cards.push(card)
    else out.push({ month: name, cards: [card] })
  }
  return out
})

function image(name: string): string {
  return `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}&format=image&version=normal`
}
</script>

<template>
  <Card class="relative flex h-full flex-col gap-0 overflow-hidden py-0">
    <div class="wrapped-banned flex flex-1 flex-col p-8">
      <p class="text-xs font-medium tracking-widest text-muted-foreground uppercase">{{ view.label }}</p>
      <h2 class="wrapped-title mt-2 text-3xl leading-tight font-extrabold">{{ view.title }}</h2>

      <div v-if="months.length > 0" class="mt-6 flex flex-wrap gap-x-3 gap-y-5">
        <section v-for="group in months" :key="group.month" class="wrapped-banned-month flex flex-col gap-2">
          <h3 class="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{{ group.month }}</h3>
          <ul class="flex flex-wrap gap-3">
            <li
              v-for="card in group.cards"
              :key="`${card.name}:${card.format}`"
              class="wrapped-banned-card flex w-(--banned-tile) min-w-0 flex-col items-center gap-2"
            >
              <CardImage
                :src="image(card.name)"
                :local="null"
                :custom="null"
                :alt="card.name"
                class="aspect-[488/680] w-full rounded-[4.5%/3.3%] object-cover shadow-[0_10px_24px_-8px_rgba(0,0,0,0.9)]"
              />
              <p class="wrapped-banned-format flex items-center justify-center gap-1 text-center text-[11px] leading-tight text-muted-foreground">
                <!-- A headstone (lucide has none), in lucide's line style. -->
                <svg viewBox="0 0 24 24" class="size-3 flex-none" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M6 20V10a6 6 0 0 1 12 0v10" />
                  <path d="M4 20h16" />
                  <path d="M12 8v6M9.5 10.5h5" />
                </svg>
                {{ card.format }}
              </p>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </Card>
</template>

<style scoped>
/* Seven tile slots a row, with the 0.75rem gap between them. */
.wrapped-banned {
  --banned-tile: calc((100cqw - 6 * 0.75rem) / 7);
  container-type: inline-size;
}
</style>
