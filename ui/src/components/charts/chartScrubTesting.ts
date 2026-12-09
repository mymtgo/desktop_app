import { findAll, type FakeNode } from '@/replay/replayTestHarness'

/**
 * Client test helpers for the charts' hover and drag (`ChartScrubLayer`).
 * Fake elements sit at the origin, so a `clientX` is an x in svg space. The
 * fake renderer has no window, so a drag never ends: it is still selected
 * while the test looks.
 */

/** The layer's pointer-catching rect. */
export function scrubRect(root: FakeNode): FakeNode {
  const found = findAll(root, (node) => node.props['data-scrub'] !== undefined)
  if (found.length !== 1) throw new Error(`expected one scrub rect, found ${found.length}`)
  return found[0]
}

function fire(target: FakeNode, name: 'onMousemove' | 'onMousedown', clientX: number) {
  ;(target.props[name] as (event: unknown) => void)({ currentTarget: target, clientX, button: 0, preventDefault: () => {} })
}

/** The pointer at `clientX` over `target`. */
export function hoverAt(target: FakeNode, clientX: number) {
  fire(target, 'onMousemove', clientX)
}

/** A press at `fromX` and a drag to `toX` over `target`. */
export function dragAcross(target: FakeNode, fromX: number, toX: number) {
  fire(target, 'onMousedown', fromX)
  fire(target, 'onMousemove', toX)
}
