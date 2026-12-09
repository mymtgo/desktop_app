/**
 * The pure parts of the charts' hover and drag-to-select (`useChartScrub`):
 * the dragged range in order, and where the tooltip sits.
 */

/** A dragged range of points, `from` before `to`. */
export type ChartRange = { from: number; to: number }

/** The range between where a drag began and where it is now, in order; null until it spans two points. */
export function orderedRange(anchor: number, end: number): ChartRange | null {
  if (anchor === end) return null
  return { from: Math.min(anchor, end), to: Math.max(anchor, end) }
}

/** The gap between the tooltip and the x it speaks for. */
const TOOLTIP_GAP = 12

/**
 * The tooltip's position in a chart `width` wide: right of `x` (the hovered
 * point, or the selection's middle), or left of it past the middle of the
 * chart, never wider than the room on its side.
 */
export function tooltipPlacement(x: number, width: number, top: number): Record<string, string> {
  if (x > width / 2) {
    return { right: `${width - x + TOOLTIP_GAP}px`, top: `${top}px`, maxWidth: `${Math.max(0, x - TOOLTIP_GAP)}px` }
  }
  return { left: `${x + TOOLTIP_GAP}px`, top: `${top}px`, maxWidth: `${Math.max(0, width - x - TOOLTIP_GAP)}px` }
}
