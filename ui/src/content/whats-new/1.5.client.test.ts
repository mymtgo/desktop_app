import { describe, expect, it } from 'vitest'
import { mountFake, textOf } from '@/replay/replayTestHarness'
import { entryFor } from './index'

const { default: Page } = await import('./1.5.vue')

describe('What\'s new in 1.5', () => {
  it('is the entry for 1.5 releases and their candidates', () => {
    expect(entryFor('1.5.0-rc.1')?.version).toBe('1.5')
    expect(entryFor('1.5.0-rc.3')?.version).toBe('1.5')
    expect(entryFor('1.5.0')?.version).toBe('1.5')
    expect(entryFor('1.4.5')?.version).toBe('1.4')
  })

  it('groups the changes, a sentence each', () => {
    const mounted = mountFake(Page)
    expect(mounted.warnings).toEqual([])
    const text = textOf(mounted.root).replace(/\s+/g, ' ')
    for (const feature of ['MyMTGO 1.5', 'Limited sync', 'New', 'Charts', 'Changes', 'Reporting problems', 'drafts and sealed runs now sync', 'keep their tournament', 'Drag across a chart', 'places Mythic by percentile', 'the match that moved it', 'split by Bo1 and Bo3', 'shades the stretches', 'ending in -D-01', 'pulled again as drafts', 'Deck styles', 'opponents by style', 'Against each style', 'games you won and the games you lost', 'Arena Cube drafts are tracked']) {
      expect(text).toContain(feature)
    }
    expect(text).not.toContain('\u2014')
  })
})
