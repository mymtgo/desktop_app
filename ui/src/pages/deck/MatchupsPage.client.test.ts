import { afterEach, describe, expect, it, vi } from 'vitest'
import { findAll, mountFake } from '@/replay/replayTestHarness'

const state = vi.hoisted(() => ({
  matchups: [] as unknown[] | null,
  styles: [] as unknown[] | null,
  error: null as Error | null,
}))
const stub = vi.hoisted(() => async (tag: string) => {
  const { defineComponent, h } = await import('vue')
  return { default: defineComponent({ inheritAttrs: false, setup: () => () => h(tag) }) }
})

vi.mock('@/composables/useDeckPage', async () => {
  const { ref } = await import('vue')
  return {
    useDeckPage: () => ({ deckId: ref(3), version: ref(null), timeframe: ref('alltime'), setTimeframe: () => {} }),
  }
})
vi.mock('@/composables/useDeckBestOf', async () => {
  const { ref } = await import('vue')
  return { useDeckBestOfContext: () => ({ bestOf: ref(null), bo1Mode: ref(false) }) }
})
vi.mock('@/composables/useScreenshot', async () => {
  const { ref } = await import('vue')
  return { useScreenshot: () => ({ capture: async () => {}, save: () => {}, saving: ref(false), saveOffered: ref(false) }) }
})
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ add: () => {} }) }))
vi.mock('@/lib/queries', async () => {
  const { ref } = await import('vue')
  return {
    useDeckMatchups: () => ({ data: ref(state.matchups), error: ref(state.error) }),
    useDeckMatchupStyles: () => ({ data: ref(state.styles) }),
  }
})
vi.mock('@/components/decks/TimeframeFilter.vue', () => stub('timeframe-filter'))
vi.mock('@/components/decks/MatchupSpread.vue', () => stub('matchup-spread'))
vi.mock('@/components/decks/StyleRecord.vue', () => stub('style-record'))
vi.mock('@/components/decks/MatchupDrawer.vue', () => stub('matchup-drawer'))
vi.mock('@/components/decks/MatchupScreenshot.vue', () => stub('matchup-screenshot'))

const { default: MatchupsPage } = await import('./MatchupsPage.vue')

const open: { unmount: () => void }[] = []
afterEach(() => {
  open.splice(0).forEach((mounted) => mounted.unmount())
  state.matchups = []
  state.styles = []
  state.error = null
})

async function mounted() {
  const page = mountFake(MatchupsPage)
  open.push(page)
  await page.settle()
  return page
}

const tags = (root: Parameters<typeof findAll>[0], tag: string) => findAll(root, (node) => node.tag === tag)

describe('the deck Matchups page', () => {
  it('shows the spread whatever the styles answer', async () => {
    state.matchups = [{ archetypeId: 1 }]
    for (const styles of [[], [{ key: 'aggro' }, { key: 'control' }], null]) {
      state.styles = styles
      const page = await mounted()
      expect(tags(page.root, 'matchup-spread'), JSON.stringify(styles)).toHaveLength(1)
      page.unmount()
      open.pop()
    }
  })

  it('shows the record by style above the spread when it has rows', async () => {
    state.matchups = [{ archetypeId: 1 }]
    state.styles = [{ key: 'aggro' }, { key: 'control' }]
    const page = await mounted()
    expect(tags(page.root, 'style-record')).toHaveLength(1)
    expect(tags(page.root, 'matchup-spread')).toHaveLength(1)
  })

  it('shows neither block on an error', async () => {
    state.error = new Error('nope')
    state.matchups = null
    const page = await mounted()
    expect(tags(page.root, 'style-record')).toEqual([])
    expect(tags(page.root, 'matchup-spread')).toEqual([])
  })
})
