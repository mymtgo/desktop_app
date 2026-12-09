import { describe, expect, it } from 'vitest'
import { orderedRange, tooltipPlacement } from './chartScrub'

describe('orderedRange', () => {
  it('orders a drag either way', () => {
    expect(orderedRange(1, 4)).toEqual({ from: 1, to: 4 })
    expect(orderedRange(4, 1)).toEqual({ from: 1, to: 4 })
  })

  it('is no range until the drag spans two points', () => {
    expect(orderedRange(2, 2)).toBeNull()
  })
})

describe('tooltipPlacement', () => {
  it('sits right of x on the left half, no wider than the room right of it', () => {
    expect(tooltipPlacement(100, 600, 10)).toEqual({ left: '112px', top: '10px', maxWidth: '488px' })
  })

  it('sits left of x past the middle, no wider than the room left of it', () => {
    expect(tooltipPlacement(500, 600, 0)).toEqual({ right: '112px', top: '0px', maxWidth: '488px' })
  })

  it('never has a negative width', () => {
    expect(tooltipPlacement(5, 6, 0).maxWidth).toBe('0px')
  })
})
