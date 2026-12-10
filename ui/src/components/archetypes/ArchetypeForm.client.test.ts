import { describe, expect, it, vi } from 'vitest'
import { htmlText, renderHtml } from '@/replay/replayTestHarness'

vi.mock('vue-router', async () => {
  const { RouterLinkStub } = await import('@/lib/testRouterStub')
  return { RouterLink: RouterLinkStub }
})
vi.mock('@/bindings', () => ({ commands: {} }))
// The real Button renders its slot through a Primitive, which the server renderer cannot do without a DOM.
vi.mock('@/components/ui/button', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    Button: defineComponent({
      inheritAttrs: false,
      props: { variant: String, asChild: Boolean },
      setup: (props, { attrs, slots }) => () =>
        props.asChild ? slots.default?.() : h('button', { type: 'button', ...attrs }, slots.default?.()),
    }),
  }
})

// The pickers need a DOM, a query client or the Tauri bridge; the form is what is under test.
vi.mock('@/components/archetypes/DekUploadButton.vue', () => ({ default: { render: () => null } }))
vi.mock('@/components/archetypes/ManaIdentityPicker.vue', () => ({ default: { render: () => null } }))
vi.mock('@/components/archetypes/MatchSelect.vue', () => ({ default: { render: () => null } }))
// The select as plain elements: the trigger shows the picked label or the placeholder.
vi.mock('@/components/ui/select', async () => {
  const { defineComponent, h } = await import('vue')
  const box = (tag: string) => defineComponent({ setup: (_, { slots }) => () => h(tag, slots.default?.()) })
  return {
    Select: defineComponent({
      props: { modelValue: String },
      setup: (props, { slots }) => () => h('div', { 'data-value': props.modelValue ?? '' }, slots.default?.()),
    }),
    SelectTrigger: box('div'),
    SelectContent: box('div'),
    SelectItem: box('span'),
    SelectValue: defineComponent({
      props: { placeholder: String },
      setup: (props) => () => h('em', props.placeholder),
    }),
  }
})

const { default: ArchetypeForm } = await import('./ArchetypeForm.vue')

const base = { name: 'Qburn', format: 'modern', submitLabel: 'Save Changes', cancelTo: '/metagame/manage' }

describe('the archetype form', () => {
  it('has a Style field, and an edit without a style cannot save', async () => {
    const { html } = await renderHtml(ArchetypeForm, { ...base, archetypeStyle: null })
    expect(htmlText(html)).toContain('Style')
    expect(html).toContain('<div data-value><div id="archetype-style"')
    expect(html).toContain('The style field is required.')
    expect(html).toMatch(/<button[^>]*disabled[^>]*type="submit"|<button[^>]*type="submit"[^>]*disabled/)
  })

  it('opens an edit with the stored style picked', async () => {
    const { html } = await renderHtml(ArchetypeForm, { ...base, archetypeStyle: 'ramp' })
    expect(html).toContain('data-value="ramp"')
    expect(html).not.toContain('The style field is required.')
  })

  it('shows a colour dot beside each style option', async () => {
    const { html } = await renderHtml(ArchetypeForm, { ...base, archetypeStyle: null })
    for (const key of ['aggro', 'tempo', 'midrange', 'control', 'combo', 'ramp']) {
      expect(html).toContain(`bg-style-${key}`)
    }
  })

  it('has no Style field for a commander archetype', async () => {
    const { html } = await renderHtml(ArchetypeForm, { ...base, archetypeStyle: null, nameOnly: true })
    expect(htmlText(html)).not.toContain('Style')
    expect(html).not.toContain('The style field is required.')
  })
})
