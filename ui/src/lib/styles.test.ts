import { describe, expect, it } from 'vitest'
import { STYLE_COLOURS, STYLE_OPTIONS, signedPoints, styleBackground } from './styles'

describe('the style options', () => {
  it('mirror the six styles in the backend order', () => {
    // Pinned against the same list in app/src/archetypes/manage.rs.
    expect(STYLE_OPTIONS).toEqual([
      { value: 'aggro', label: 'Aggro' },
      { value: 'tempo', label: 'Tempo' },
      { value: 'midrange', label: 'Midrange' },
      { value: 'control', label: 'Control' },
      { value: 'combo', label: 'Combo' },
      { value: 'ramp', label: 'Ramp' },
    ])
  })
})

describe('the style colours', () => {
  it('give each style its own class and fall back to Unclassified', () => {
    expect(Object.keys(STYLE_COLOURS).sort()).toEqual([...STYLE_OPTIONS.map((o) => o.value), 'unclassified'].sort())
    expect(styleBackground('aggro')).toBe('bg-style-aggro')
    expect(styleBackground('ramp')).toBe('bg-style-ramp')
    expect(styleBackground(null)).toBe('bg-style-unclassified')
    expect(styleBackground('tribal')).toBe('bg-style-unclassified')
  })

  it('writes a change with its sign, and a rounded zero without one', () => {
    expect(signedPoints(1.1)).toBe('+1.1')
    expect(signedPoints(-0.5)).toBe('-0.5')
    expect(signedPoints(0)).toBe('0.0')
    expect(signedPoints(-0.04)).toBe('0.0')
    expect(signedPoints(null)).toBe('')
  })
})
