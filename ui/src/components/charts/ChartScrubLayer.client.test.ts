import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { useChartScrub } from '@/composables/useChartScrub'
import { findAll, mountFake } from '@/replay/replayTestHarness'
import { dragAcross, hoverAt, scrubRect } from './chartScrubTesting'

const { default: ChartScrubLayer } = await import('./ChartScrubLayer.vue')

const PLOT = { left: 10, top: 5, right: 310, bottom: 105 }

/** The layer over four points at x 10, 110, 210 and 310. */
const Host = defineComponent(() => {
  const scrub = useChartScrub({ xs: ref([10, 110, 210, 310]), width: ref(320), top: PLOT.top })
  return () => h('svg', [h(ChartScrubLayer, { scrub, plot: PLOT })])
})

const marked = (mounted: ReturnType<typeof mountFake>, name: string) =>
  findAll(mounted.root, (node) => node.props[name] !== undefined)

describe('the chart scrub layer', () => {
  it('catches the pointer over the plot and draws nothing else at rest', () => {
    const mounted = mountFake(Host)
    expect(mounted.warnings).toEqual([])
    const rect = scrubRect(mounted.root)
    expect(rect.props).toMatchObject({ x: 10, y: 5, width: 300, height: 100, fill: 'transparent' })
    expect(marked(mounted, 'data-crosshair')).toEqual([])
    expect(marked(mounted, 'data-selection')).toEqual([])
  })

  it('draws the crosshair at the hovered point', async () => {
    const mounted = mountFake(Host)
    hoverAt(scrubRect(mounted.root), 120)
    await mounted.settle()
    const crosshair = marked(mounted, 'data-crosshair')
    expect(crosshair).toHaveLength(1)
    expect(crosshair[0].props).toMatchObject({ x1: 110, x2: 110, y1: 5, y2: 105 })
  })

  it('shades a dragged range and drops the crosshair', async () => {
    const mounted = mountFake(Host)
    dragAcross(scrubRect(mounted.root), 300, 100)
    await mounted.settle()
    const selection = marked(mounted, 'data-selection')
    expect(selection).toHaveLength(1)
    expect(selection[0].props).toMatchObject({ x: 110, width: 200, y: 5, height: 100 })
    expect(marked(mounted, 'data-crosshair')).toEqual([])
  })
})
