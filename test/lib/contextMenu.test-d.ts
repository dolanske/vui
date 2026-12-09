import type { ContextMenuItem } from '../../src/components/ContextMenu/contextMenu'
import { describe, expectTypeOf, it } from 'vitest'
import { defineComponent } from 'vue'

const RouterLink = defineComponent({})
function onSelect(): void {}

describe('context menu item types', () => {
  it('accepts every kind of item', () => {
    const items: ContextMenuItem[] = [
      { label: 'Reply', shortcut: 'R', onSelect },
      { label: 'Delete', danger: true, disabled: true, keepOpen: true, onSelect },
      { label: 'Open', href: '/a', target: '_blank' },
      { label: 'Download', href: '/file', download: 'file.txt', onSelect },
      { label: 'Settings', to: { name: 'settings' }, as: RouterLink },
      { label: 'React', items: [{ label: 'Like', onSelect }] },
      { type: 'checkbox', label: 'Pinned', checked: true, onSelect: (checked) => { expectTypeOf(checked).toEqualTypeOf<boolean>() } },
      { type: 'radio', label: 'Newest', checked: false, onSelect },
      { type: 'separator' },
      { type: 'label', label: 'Sort by' },
      { type: 'custom', component: RouterLink, props: { messageId: 1 } },
    ]
    expectTypeOf(items).toEqualTypeOf<ContextMenuItem[]>()
  })

  it('rejects invalid combinations', () => {
    const items: ContextMenuItem[] = [
      // @ts-expect-error an action can not also open a submenu
      { label: 'X', onSelect, items: [] },
      // @ts-expect-error a link uses either href or to
      { label: 'X', href: '/a', to: '/b' },
      // @ts-expect-error `to` needs the link component in `as`
      { label: 'X', to: '/b' },
      // @ts-expect-error an item has to do something
      { label: 'X' },
      // @ts-expect-error checkbox items need `checked`
      { type: 'checkbox', label: 'X', onSelect },
      // @ts-expect-error separators have no label
      { type: 'separator', label: 'X' },
    ]
    expectTypeOf(items).toEqualTypeOf<ContextMenuItem[]>()
  })
})
