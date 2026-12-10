<script setup lang="ts">
import type { StyleRecordView } from '@/bindings'
import HomeCard from '@/components/dashboard/HomeCard.vue'
import StyleRecordRow from '@/components/decks/StyleRecordRow.vue'

/**
 * Against each style: your record against each opponent deck style. The
 * backend leaves the list empty when too few styles have matches, so an
 * empty list shows nothing.
 */
defineProps<{ styles: StyleRecordView[] }>()
</script>

<template>
  <HomeCard v-if="styles.length" title="Against each style">
    <ul class="flex flex-col">
      <StyleRecordRow v-for="row in styles" :key="row.key ?? 'unclassified'" :row="row" />
    </ul>
  </HomeCard>
</template>
