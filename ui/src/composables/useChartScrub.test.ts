import { afterEach, describe, expect, it } from 'vitest'
import { effectScope, nextTick, ref, type EffectScope } from 'vue'
import { useChartScrub } from './useChartScrub'

/** A fake event over an svg child whose svg sits at the origin, so `clientX` is the svg x. */
function at(clientX: number, button = 0) {
  const svg = { getBoundingClientRect: () => ({ left: 0 }) }
  return { clientX, button, currentTarget: { ownerSVGElement: svg }, preventDefault: () => {} } as unknown as MouseEvent
}

let scope: EffectScope | null = null

function setup() {
  const xs = ref([0, 100, 200, 300])
  const mode = ref('a')
  scope = effectScope()
  const scrub = scope.run(() => useChartScrub({ xs, width: ref(400), top: 8, resetOn: [mode] }))!
  return { xs, mode, scrub }
}

afterEach(() => {
  scope?.stop()
  scope = null
})

describe('useChartScrub', () => {
  it('hovers the nearest point and places the tooltip by it', () => {
    const { scrub } = setup()
    scrub.onMove(at(90))
    expect(scrub.hovered.value).toBe(1)
    expect(scrub.hoveredX.value).toBe(100)
    expect(scrub.tooltipStyle.value).toMatchObject({ left: '112px', top: '8px' })
    scrub.onLeave()
    expect(scrub.hovered.value).toBeNull()
  })

  it('selects the points a drag spans, and hovers nothing while it shows', () => {
    const { scrub } = setup()
    scrub.onDown(at(290))
    scrub.onMove(at(110))
    expect(scrub.range.value).toEqual({ from: 1, to: 3 })
    expect(scrub.selection.value).toEqual({ x1: 100, x2: 300 })
    expect(scrub.hovered.value).toBeNull()
    expect(scrub.tooltipStyle.value).toMatchObject({ left: '212px' })
    // Leaving the chart keeps the range.
    scrub.onLeave()
    expect(scrub.range.value).toEqual({ from: 1, to: 3 })
  })

  it('a press that has not moved off its point is no range yet', () => {
    const { scrub } = setup()
    scrub.onDown(at(0))
    scrub.onMove(at(10))
    expect(scrub.range.value).toBeNull()
    expect(scrub.hovered.value).toBe(0)
  })

  it('takes the left button only', () => {
    const { scrub } = setup()
    scrub.onDown(at(0, 2))
    scrub.onMove(at(300))
    expect(scrub.range.value).toBeNull()
  })

  it('clears the range on a reset source and when the number of points changes', async () => {
    const { xs, mode, scrub } = setup()
    scrub.onDown(at(0))
    scrub.onMove(at(300))
    mode.value = 'b'
    await nextTick()
    expect(scrub.range.value).toBeNull()

    scrub.onDown(at(0))
    scrub.onMove(at(300))
    xs.value = [0, 150, 300]
    await nextTick()
    expect(scrub.range.value).toBeNull()
  })
})
