/**
 * The six deck styles in display order, as the backend's `Super::ALL`
 * (`archetypes` crate) keys and labels. Mirrored here because the create
 * form has no backend view to carry them; `styles.test.ts` and a Rust test
 * pin the same list, and the backend refuses any other key.
 */
export const STYLE_OPTIONS = [
  { value: 'aggro', label: 'Aggro' },
  { value: 'tempo', label: 'Tempo' },
  { value: 'midrange', label: 'Midrange' },
  { value: 'control', label: 'Control' },
  { value: 'combo', label: 'Combo' },
  { value: 'ramp', label: 'Ramp' },
] as const

/**
 * The background class of each style's colour, keyed by style key, with
 * `unclassified` for a null key. Written out whole because Tailwind only
 * emits classes it finds as complete strings in the source.
 */
export const STYLE_COLOURS: Record<string, string> = {
  aggro: 'bg-style-aggro',
  tempo: 'bg-style-tempo',
  midrange: 'bg-style-midrange',
  control: 'bg-style-control',
  combo: 'bg-style-combo',
  ramp: 'bg-style-ramp',
  unclassified: 'bg-style-unclassified',
}

/** The colour class of a style key; null (Unclassified) and unknown keys get the grey. */
export function styleBackground(key: string | null): string {
  return (key !== null && STYLE_COLOURS[key]) || STYLE_COLOURS.unclassified
}

/** A change in points with its sign: "+1.1", "-0.5", "0.0"; empty for none. */
export function signedPoints(value: number | null): string {
  if (value === null) return ''
  const rounded = Math.round(value * 10) / 10
  if (rounded === 0) return '0.0'
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}`
}

/** The label of a style key, for a tooltip; empty for null or unknown. */
export function styleLabel(key: string | null): string {
  return STYLE_OPTIONS.find((option) => option.value === key)?.label ?? ''
}
