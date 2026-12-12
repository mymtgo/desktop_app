<script setup lang="ts">
import { LifeBuoy, LineChart, Palette, Sparkles, Wrench } from 'lucide-vue-next'

// What's new in 1.5: MTGO limited sync (#919), chart ranges (#920), deck
// styles (#922), turns in games won and lost on Game Stats (#923) and Arena
// Cube tracking (#926). It
// ships on edge as 1.5.0-rc.N first. Grouped, one sentence a point.

// Data, not markup: a long static list compiles to one static block, which
// the test renderer cannot mount.
const groups = [
  {
    name: 'New',
    icon: Sparkles,
    points: [
      'Your MTGO drafts and sealed runs now sync to your other devices with their deck, matches and record, as Arena runs already do.',
      'Swiss and elimination drafts keep their tournament when they sync, so they show on the Limited page of every device.',
    ],
  },
  {
    name: 'Deck styles',
    icon: Palette,
    points: [
      'Archetypes now have a style: aggro, tempo, midrange, control, combo or ramp.',
      'The Metagame page shows your opponents by style, with each style\'s share of your matches and how it moved since the previous window.',
      'The Matchups pages show your record against each style and can sort by style, and the dashboard has an "Against each style" card.',
      'Your own archetypes need a style when you create or edit them.',
    ],
  },
  {
    name: 'Charts',
    icon: LineChart,
    points: [
      'Every line chart answers a hover with the nearest point and a crosshair.',
      'Drag across a chart to select a stretch: it stays shaded and the tooltip sums it up, with the record, win rate and decks played in that stretch. Click or press Escape to clear it.',
      'The rank chart gives each reading its own slot, zooms to the tiers you reached and places Mythic by percentile.',
      'Each rank reading has a tooltip with its rank, the change since the last reading, the match that moved it and your season record so far.',
      'Dragging across the rank chart shows how far you climbed, your record split by Bo1 and Bo3, and your peak.',
      'On an Arena deck\'s page, the rank chart shades the stretches you played that deck.',
    ],
  },
  {
    name: 'Changes',
    icon: Wrench,
    points: [
      'The decks MTGO saves for each draft (named by date and event, ending in -D-01 and so on) count as limited, so they no longer show on the Decks page, the dashboard or Wrapped.',
      'A deck\'s Game Stats page shows turns per game in the games you won and the games you lost.',
      'Draft runs that a 1.4 device pulled as leagues are pulled again as drafts once that device updates.',
      'Arena Cube drafts are tracked: their matches, decks and runs show like any other Arena draft, as an Arena Cube run on the Limited page.',
    ],
  },
  {
    name: 'Reporting problems',
    icon: LifeBuoy,
    points: [
      'If a draft or sealed run is missing on another device after both have synced, tell us on Discord which event it was and when you played it.',
    ],
  },
]
</script>

<template>
  <header class="release-hero">
    <p class="release-eyebrow">MyMTGO 1.5</p>
    <h1 class="release-title">Limited sync</h1>
    <p class="release-lede">
      Your MTGO drafts and sealed runs follow you to every device, archetypes have a style, and every chart lets you drag across a stretch to sum it up.
    </p>
  </header>

  <section v-for="group in groups" :key="group.name" class="release-group">
    <h3 class="release-group-name">
      <component :is="group.icon" :size="18" class="release-group-icon" aria-hidden="true" />
      {{ group.name }}
    </h3>
    <ul class="release-points">
      <li v-for="point in group.points" :key="point">{{ point }}</li>
    </ul>
  </section>
</template>

<style scoped>
.release-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding: 2.5rem 0 1.5rem;
  text-align: center;
}

.release-title {
  font-family: 'Bungee', sans-serif;
  font-size: clamp(2.25rem, 6vw, 3.5rem);
  font-weight: 400;
  line-height: 1;
  letter-spacing: 0.02em;
  color: var(--color-foreground);
  text-shadow: 3px 3px 0 rgb(0 0 0 / 0.6);
}

.release-eyebrow {
  font-size: 0.8rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #d9b77e;
}

.release-lede {
  max-width: 34rem;
  font-size: 0.95rem;
  line-height: 1.6;
}

.release-group {
  padding: 0.9rem 0;
  border-top: 1px solid var(--color-border);
}

.release-group-name {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding-top: 0;
  margin-bottom: 0.4rem;
  font-size: 0.875rem;
}

.release-group-icon {
  flex-shrink: 0;
  color: #d9b77e;
}

.release-points {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding-left: 1.85rem;
  list-style: disc;
}
</style>
