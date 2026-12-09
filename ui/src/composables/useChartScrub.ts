import { useEventListener } from '@vueuse/core'
import { computed, ref, toValue, watch, type MaybeRefOrGetter, type Ref, type WatchSource } from 'vue'
import { nearestIndex } from '@/lib/charts'
import { orderedRange, tooltipPlacement } from '@/lib/chartScrub'

/**
 * Hover and drag-to-select on one line chart (`ChartScrubLayer` draws it).
 * Hovering snaps to the nearest point; pressing, dragging and releasing
 * selects the points between, which stay selected until a click without a
 * drag, Escape, a reset source changing or the number of points changing.
 * While a range is selected nothing is hovered, so a chart never shows both
 * tooltips.
 */
export function useChartScrub(options: {
  /** Each point's x in svg space. */
  xs: Ref<number[]>
  /** The chart's width, for the tooltip's side. */
  width: Ref<number>
  /** The tooltip's top, in pixels from the chart's top. */
  top: MaybeRefOrGetter<number>
  /** What clears the range when it changes: a mode switch, new data. */
  resetOn?: WatchSource[]
}) {
  const pointer = ref<number | null>(null)
  /** Where a drag began and where it is now. */
  const drag = ref<{ anchor: number; end: number } | null>(null)
  const dragging = ref(false)

  const range = computed(() => (drag.value ? orderedRange(drag.value.anchor, drag.value.end) : null))
  const hovered = computed(() => (range.value ? null : pointer.value))
  const hoveredX = computed(() => (hovered.value === null ? null : (options.xs.value[hovered.value] ?? null)))

  /** The selected range's left and right edges. */
  const selection = computed(() => {
    if (!range.value) return null
    const x1 = options.xs.value[range.value.from]
    const x2 = options.xs.value[range.value.to]
    return x1 === undefined || x2 === undefined ? null : { x1, x2 }
  })

  const tooltipStyle = computed(() => {
    const x = selection.value ? (selection.value.x1 + selection.value.x2) / 2 : (hoveredX.value ?? 0)
    return tooltipPlacement(x, options.width.value, toValue(options.top))
  })

  function indexAt(event: MouseEvent): number | null {
    // Measure from the svg, not the element: the points' x is in svg space.
    const target = event.currentTarget as SVGGraphicsElement
    const box = (target.ownerSVGElement ?? target).getBoundingClientRect()
    const index = nearestIndex(options.xs.value, event.clientX - box.left)
    return index < 0 ? null : index
  }

  function onMove(event: MouseEvent) {
    const index = indexAt(event)
    pointer.value = index
    if (dragging.value && drag.value && index !== null) drag.value = { ...drag.value, end: index }
  }

  function onDown(event: MouseEvent) {
    if (event.button !== 0) return
    const index = indexAt(event)
    if (index === null) return
    // No text selection while dragging.
    event.preventDefault()
    dragging.value = true
    drag.value = { anchor: index, end: index }
  }

  /** The pointer left the chart: nothing hovered, the range stays. */
  function onLeave() {
    pointer.value = null
  }

  function clear() {
    drag.value = null
    dragging.value = false
  }

  // A drag ends wherever the button comes up; a click without a drag clears the range.
  // The default target (the window), not an explicit `window`: the client tests have none.
  useEventListener('mouseup', () => {
    if (!dragging.value) return
    dragging.value = false
    if (!range.value) drag.value = null
  })
  useEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Escape') clear()
  })
  watch([() => options.xs.value.length, ...(options.resetOn ?? [])], clear)

  return { hovered, hoveredX, range, selection, tooltipStyle, onMove, onDown, onLeave }
}

export type ChartScrub = ReturnType<typeof useChartScrub>
