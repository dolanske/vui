import type { VNode } from 'vue'
import type { ContextMenuContext } from '../../src/components/ContextMenu/contextMenu'
import { mount } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import Commands from '../../src/components/Commands/Commands.vue'
import { closeContextMenu, useContextMenu } from '../../src/components/ContextMenu/contextMenu'
import ContextMenu from '../../src/components/ContextMenu/ContextMenu.vue'
import CopyClipboard from '../../src/components/CopyClipboard/CopyClipboard.vue'
import Dropdown from '../../src/components/Dropdown/Dropdown.vue'
import DropdownItem from '../../src/components/Dropdown/DropdownItem.vue'
import Menubar from '../../src/components/Menubar/Menubar.vue'
import MenuItem from '../../src/components/Menubar/MenuItem.vue'
import Modal from '../../src/components/Modal/Modal.vue'
import PopoutHover from '../../src/components/Popout/PopoutHover.vue'
import Tooltip from '../../src/components/Tooltip/Tooltip.vue'
import { flush, mockLayout, pressKey, withTransitions } from '../helpers'

beforeAll(mockLayout)

const settle = () => flush(80)

describe('dropdown', () => {
  it('is a keyboard operable menu which never steals focus', async () => {
    let clicked = 0
    const App = defineComponent({
      render: () => h(Modal, { open: true }, {
        default: () => [
          h('input', { id: 'other' }),
          h(Dropdown, null, {
            trigger: ({ toggle }: any) => h('button', { id: 'trigger', onClick: toggle }, 'Menu'),
            default: () => [
              h(DropdownItem, { onClick: () => clicked++ }, () => 'Apple'),
              h(DropdownItem, { disabled: true }, () => 'Banana'),
              h(DropdownItem, null, () => 'Cherry'),
            ],
          }),
        ],
      }),
    })
    const wrapper = mount(App, withTransitions)
    await settle()

    const trigger = document.getElementById('trigger')!
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.parentElement?.getAttribute('role')).toBeNull()

    trigger.focus()
    pressKey(trigger, 'ArrowDown')
    await settle()
    const menu = document.querySelector('.vui-dropdown')!
    expect(menu.getAttribute('role')).toBe('menu')
    expect(trigger.getAttribute('aria-controls')).toBe(menu.id)
    expect(document.activeElement?.textContent?.trim()).toBe('Apple')

    pressKey(document.activeElement!, 'ArrowDown')
    expect(document.activeElement?.textContent?.trim()).toBe('Cherry')
    pressKey(document.activeElement!, 'Home')
    expect(document.activeElement?.textContent?.trim()).toBe('Apple')
    pressKey(document.activeElement!, 'c')
    expect(document.activeElement?.textContent?.trim()).toBe('Cherry')

    // Escape closes the menu only, not the modal it is in
    pressKey(document.activeElement!, 'Escape')
    await settle()
    expect(document.querySelector('.vui-dropdown')).toBeNull()
    expect(document.querySelector('.vui-modal')).not.toBeNull()
    expect(document.activeElement).toBe(trigger)

    trigger.click()
    await settle()
    ;(document.querySelector('.vui-dropdown-item') as HTMLElement).click()
    await settle()
    expect(clicked).toBe(1)
    expect(document.querySelector('.vui-dropdown')).toBeNull()

    trigger.click()
    await settle()
    const other = document.getElementById('other')!
    other.focus()
    await settle()
    expect(document.querySelector('.vui-dropdown')).toBeNull()
    expect(document.activeElement).toBe(other)
    wrapper.unmount()
  })
})

describe('dropdown with plain content', () => {
  it('stays open when non-focusable content inside it is clicked', async () => {
    const App = defineComponent({
      render: () => h(Dropdown, { role: 'dialog' }, {
        trigger: ({ toggle }: any) => h('button', { id: 'plain-trigger', onClick: toggle }, 'Open'),
        default: () => [h('p', { class: 'plain-text' }, 'Plain text'), h('button', { id: 'inner' }, 'Inner')],
      }),
    })
    const wrapper = mount(App, withTransitions)
    await settle()

    document.getElementById('plain-trigger')!.click()
    await settle()
    const popout = document.querySelector<HTMLElement>('.vui-dropdown')!
    expect(popout.getAttribute('tabindex')).toBe('-1')

    // A mousedown on plain text moves focus to the closest focusable
    // ancestor, which is the popout itself
    document.getElementById('inner')!.focus()
    popout.focus()
    await settle()
    expect(document.querySelector('.vui-dropdown')).not.toBeNull()
    wrapper.unmount()
  })
})

describe('context menu', () => {
  const mounted: Array<{ unmount: () => void }> = []

  afterEach(() => {
    closeContextMenu()
    mounted.splice(0).forEach(wrapper => wrapper.unmount())
  })

  function mountApp(render: () => VNode) {
    const wrapper = mount(defineComponent({ render }), withTransitions)
    mounted.push(wrapper)
    return wrapper
  }

  function rightClick(el: Element, init: MouseEventInit = {}): boolean {
    return el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 20, button: 2, ...init }))
  }

  const popup = () => document.querySelector<HTMLElement>('.vui-context-menu-popup')
  const labelOf = (el: Element) => el.querySelector('.vui-dropdown-item-slot')?.textContent?.trim()
  const labels = () => [...(popup()?.querySelectorAll('[role^="menuitem"]') ?? [])].map(labelOf)
  const item = (label: string) => [...document.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find(el => labelOf(el) === label)!
  const noop = () => {}

  const Message = defineComponent({
    props: { onReply: { type: Function, default: noop } },
    setup(props) {
      const el = ref<HTMLElement | null>(null)
      const { isOpen } = useContextMenu(el, () => [{ label: 'Reply', onSelect: ctx => props.onReply(ctx) }], { title: 'Message' })
      return () => h('div', { ref: el, class: ['message', { highlighted: isOpen.value }] }, 'Hello')
    },
  })

  it('merges the items of every scope under the cursor, innermost first', async () => {
    let replyContext: ContextMenuContext | undefined
    mountApp(() => h(ContextMenu, { items: [{ label: 'Reload', onSelect: noop }] }, () => [
      h('div', { class: 'outside' }, 'outside'),
      h(ContextMenu, { title: 'Chat', items: [{ label: 'Mute', onSelect: noop }] }, () => [
        h(Message, { onReply: (ctx: ContextMenuContext) => replyContext = ctx }),
        h('div', { class: 'chat-background' }, 'background'),
      ]),
    ]))
    await settle()

    const message = document.querySelector('.message')!
    expect(rightClick(message)).toBe(false)
    await settle()
    expect(labels()).toEqual(['Reply', 'Mute', 'Reload'])
    expect([...popup()!.querySelectorAll('.vui-dropdown-title')].map(el => el.textContent?.trim())).toEqual(['Message', 'Chat'])
    expect(popup()!.querySelectorAll('.vui-divider')).toHaveLength(2)
    expect(document.activeElement?.textContent?.trim()).toBe('Reply')
    expect(message.classList.contains('highlighted')).toBe(true)
    expect(message.hasAttribute('data-vui-context-open')).toBe(true)

    item('Reply').click()
    await settle()
    expect(popup()).toBeNull()
    expect(replyContext?.target).toBe(message)
    expect(message.hasAttribute('data-vui-context-open')).toBe(false)

    rightClick(document.querySelector('.chat-background')!)
    await settle()
    expect(labels()).toEqual(['Mute', 'Reload'])

    rightClick(document.querySelector('.outside')!)
    await settle()
    expect(labels()).toEqual(['Reload'])
  })

  it('respects inherit, disabled and empty scopes', async () => {
    const inherit = ref(true)
    const disabled = ref(false)
    mountApp(() => h(ContextMenu, { items: [{ label: 'App', onSelect: noop }] }, () => [
      h(ContextMenu, { items: [{ label: 'Inner', onSelect: noop }], inherit: inherit.value, disabled: disabled.value }, () => h('div', { class: 'inner' }, 'inner')),
    ]))
    const Empty = mount(defineComponent({ render: () => h(ContextMenu, null, () => h('div', { class: 'empty' }, 'empty')) }), withTransitions)
    mounted.push(Empty)
    await settle()

    rightClick(document.querySelector('.inner')!)
    await settle()
    expect(labels()).toEqual(['Inner', 'App'])

    inherit.value = false
    await settle()
    rightClick(document.querySelector('.inner')!)
    await settle()
    expect(labels()).toEqual(['Inner'])

    disabled.value = true
    await settle()
    rightClick(document.querySelector('.inner')!)
    await settle()
    expect(labels()).toEqual(['App'])

    // Nothing to show, the browser's menu opens
    expect(rightClick(document.querySelector('.empty')!)).toBe(true)
    await settle()
    expect(popup()).toBeNull()
  })

  it('lets inner scopes replace items with the same id', async () => {
    mountApp(() => h(ContextMenu, { items: [{ id: 'copy', label: 'Copy page', onSelect: noop }, { label: 'Reload', onSelect: noop }] }, () => [
      h(ContextMenu, { items: [{ id: 'copy', label: 'Copy message', onSelect: noop }] }, () => h('div', { class: 'inner' }, 'inner')),
    ]))
    await settle()

    rightClick(document.querySelector('.inner')!)
    await settle()
    expect(labels()).toEqual(['Copy message', 'Reload'])
  })

  it('leaves Shift+right-click and text fields to the browser', async () => {
    mountApp(() => h(ContextMenu, { items: [{ label: 'App', onSelect: noop }] }, () => [
      h('div', { class: 'area' }, 'area'),
      h('input', { class: 'field' }),
      h(ContextMenu, { items: [{ label: 'Composer', onSelect: noop }], editable: true }, () => h('textarea', { class: 'composer' })),
    ]))
    await settle()

    expect(rightClick(document.querySelector('.area')!, { shiftKey: true })).toBe(true)
    expect(rightClick(document.querySelector('.field')!)).toBe(true)
    await settle()
    expect(popup()).toBeNull()

    expect(rightClick(document.querySelector('.composer')!)).toBe(false)
    await settle()
    expect(labels()).toEqual(['Composer', 'App'])
  })

  it('includes parent items in teleported content', async () => {
    mountApp(() => h(ContextMenu, { items: [{ label: 'App', onSelect: noop }] }, () => [
      h(Modal, { open: true }, () => h(ContextMenu, { items: [{ label: 'Dialog', onSelect: noop }] }, () => h('div', { class: 'in-modal' }, 'content'))),
    ]))
    await settle()

    const target = document.querySelector('.in-modal')!
    expect(target.closest('.vui-context-menu')?.parentElement?.closest('.vui-context-menu')).toBeNull()
    rightClick(target)
    await settle()
    expect(labels()).toEqual(['Dialog', 'App'])
  })

  it('opens submenus with the keyboard', async () => {
    const selected: string[] = []
    mountApp(() => h(ContextMenu, {
      items: [
        { label: 'React', items: [
          { label: 'Like', onSelect: () => selected.push('like') },
          { label: 'Love', onSelect: () => selected.push('love') },
        ] },
        { label: 'Other', onSelect: noop },
      ],
    }, () => h('div', { class: 'area' }, 'area')))
    await settle()

    rightClick(document.querySelector('.area')!)
    await settle()
    expect(labelOf(document.activeElement!)).toBe('React')
    expect(document.activeElement?.getAttribute('aria-haspopup')).toBe('menu')

    pressKey(document.activeElement!, 'ArrowRight')
    await settle()
    expect(document.activeElement?.textContent?.trim()).toBe('Like')

    pressKey(document.activeElement!, 'ArrowDown')
    await settle()
    expect(document.activeElement?.textContent?.trim()).toBe('Love')

    pressKey(document.activeElement!, 'ArrowLeft')
    await settle()
    expect(document.activeElement?.textContent?.trim()).toBe('React')
    // Returning focus to the trigger does not open the submenu again
    await flush(250)
    expect(item('Like')).toBeUndefined()

    pressKey(document.activeElement!, 'ArrowRight')
    await settle()
    ;(document.activeElement as HTMLElement).click()
    await settle()
    expect(selected).toEqual(['like'])
    expect(popup()).toBeNull()
  })

  it('keeps checkbox and radio items reactive while open', async () => {
    const compact = ref(false)
    const sort = ref('new')
    mountApp(() => h(ContextMenu, {
      items: () => [
        { type: 'checkbox', label: 'Compact', checked: compact.value, keepOpen: true, onSelect: (value) => { compact.value = value } },
        { type: 'separator' },
        { type: 'label', label: 'Sort' },
        { type: 'radio', label: 'Newest', checked: sort.value === 'new', onSelect: () => { sort.value = 'new' } },
        { type: 'radio', label: 'Oldest', checked: sort.value === 'old', onSelect: () => { sort.value = 'old' } },
      ],
    }, () => h('div', { class: 'area' }, 'area')))
    await settle()

    rightClick(document.querySelector('.area')!)
    await settle()
    expect(item('Compact').getAttribute('role')).toBe('menuitemcheckbox')
    expect(item('Compact').getAttribute('aria-checked')).toBe('false')
    expect(item('Newest').getAttribute('role')).toBe('menuitemradio')

    item('Compact').click()
    await settle()
    expect(compact.value).toBe(true)
    expect(item('Compact').getAttribute('aria-checked')).toBe('true')

    item('Oldest').click()
    await settle()
    expect(sort.value).toBe('old')
    expect(popup()).toBeNull()
  })

  it('opens from a button and returns focus to it', async () => {
    const Row = defineComponent({
      setup() {
        const el = ref<HTMLElement | null>(null)
        const { open } = useContextMenu(el, [{ label: 'Edit', onSelect: noop }])
        return () => h('div', { ref: el }, h('button', { class: 'more', onClick: open }, '...'))
      },
    })
    mountApp(() => h(ContextMenu, { items: [{ label: 'App', onSelect: noop }] }, () => h(Row)))
    await settle()

    const button = document.querySelector<HTMLButtonElement>('.more')!
    button.focus()
    button.click()
    await settle()
    expect(labels()).toEqual(['Edit', 'App'])
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(button.getAttribute('aria-controls')).toBe(popup()!.id)
    expect(document.activeElement?.textContent?.trim()).toBe('Edit')

    pressKey(document.activeElement!, 'Escape')
    await settle()
    expect(popup()).toBeNull()
    expect(document.activeElement).toBe(button)
    expect(button.getAttribute('aria-expanded')).toBe('false')

    // Clicking the button again closes the menu
    button.click()
    await settle()
    expect(popup()).not.toBeNull()
    button.click()
    await settle()
    expect(popup()).toBeNull()
  })

  it('renders links, shortcuts, danger items and the menu slot', async () => {
    mountApp(() => h(ContextMenu, {
      items: [
        { label: 'Open', href: '/messages/1', target: '_blank' },
        { label: 'Download', href: '/file.txt', download: true },
        { label: 'Delete', danger: true, shortcut: 'Ctrl+D', onSelect: noop },
        { label: 'Hidden', hidden: true, onSelect: noop },
      ],
    }, {
      default: () => h('div', { class: 'area' }, 'area'),
      menu: ({ close }: { close: () => void }) => h(DropdownItem, { class: 'slot-item', onClick: close }, () => 'From slot'),
    }))
    await settle()

    rightClick(document.querySelector('.area')!)
    await settle()
    expect(labels()).toEqual(['Open', 'Download', 'Delete', 'From slot'])

    const open = item('Open')
    expect(open.tagName).toBe('A')
    expect(open.getAttribute('href')).toBe('/messages/1')
    expect(open.getAttribute('target')).toBe('_blank')
    expect(open.getAttribute('rel')).toBe('noopener')
    expect(item('Download').getAttribute('download')).toBe('')

    const remove = item('Delete')
    expect(remove.classList.contains('vui-dropdown-item-danger')).toBe(true)
    expect(remove.getAttribute('aria-keyshortcuts')).toBe('Control+D')
    expect(remove.querySelector('.vui-dropdown-item-hint')?.textContent).toContain('D')

    item('From slot').click()
    await settle()
    expect(popup()).toBeNull()
  })

  it('warns when useContextMenu has no <ContextMenu> to render in', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(noop)
    const Lonely = defineComponent({
      setup() {
        useContextMenu(ref(null), [])
        return () => h('div')
      },
    })
    mount(Lonely).unmount()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[useContextMenu]'))
    warn.mockRestore()
  })
})

describe('menubar', () => {
  it('follows the menubar keyboard pattern', async () => {
    const App = defineComponent({
      render: () => h(Menubar, null, () => [
        h(MenuItem, null, { default: () => h('button', { id: 'file' }, 'File'), menu: () => h(DropdownItem, null, () => 'New') }),
        h(MenuItem, null, { default: () => h('button', { id: 'edit' }, 'Edit'), menu: () => h(DropdownItem, null, () => 'Undo') }),
      ]),
    })
    const wrapper = mount(App, withTransitions)
    await settle()

    const file = document.getElementById('file')!
    const edit = document.getElementById('edit')!
    expect(wrapper.find('[role=menubar]').exists()).toBe(true)
    expect(file.getAttribute('role')).toBe('menuitem')
    expect([file.getAttribute('tabindex'), edit.getAttribute('tabindex')]).toEqual(['0', '-1'])

    file.focus()
    pressKey(file, 'ArrowRight')
    await settle()
    expect(document.activeElement).toBe(edit)

    pressKey(edit, 'ArrowDown')
    await settle()
    expect(document.activeElement?.textContent?.trim()).toBe('Undo')

    pressKey(document.activeElement!, 'ArrowLeft')
    await settle()
    expect(document.activeElement?.textContent?.trim()).toBe('New')

    ;(document.activeElement as HTMLElement).click()
    await settle()
    expect(document.querySelector('[role=menu]')).toBeNull()
    wrapper.unmount()
  })
})

describe('tooltip', () => {
  it('shows on keyboard focus and hides on Escape', async () => {
    const wrapper = mount(Tooltip, { ...withTransitions, slots: { default: () => h('button', { id: 'tip-trigger' }, 'hi'), tooltip: () => 'Tip' } })
    const trigger = document.getElementById('tip-trigger')!
    const matches = Element.prototype.matches
    Element.prototype.matches = function (selector: string) {
      return selector === ':focus-visible' ? true : matches.call(this, selector)
    }

    trigger.focus()
    await settle()
    const tip = document.querySelector('[role=tooltip]')
    expect(tip).not.toBeNull()
    expect(trigger.getAttribute('aria-describedby')).toBe(tip?.id)

    pressKey(trigger, 'Escape')
    await settle()
    expect(document.querySelector('[role=tooltip]')).toBeNull()

    Element.prototype.matches = matches
    wrapper.unmount()
  })
})

describe('copy clipboard', () => {
  it('only adds button semantics to plain content', async () => {
    const plain = mount(CopyClipboard, { props: { text: 'x' }, slots: { default: () => 'text' } })
    await flush()
    expect(plain.get('.vui-copy-clipboard-trigger').attributes('role')).toBe('button')
    expect(plain.get('.vui-copy-clipboard-trigger').attributes('tabindex')).toBe('0')
    expect(plain.find('[aria-live]').exists()).toBe(true)

    const withButton = mount(CopyClipboard, { props: { text: 'x' }, slots: { default: () => h('button', 'Copy') } })
    await flush()
    expect(withButton.get('.vui-copy-clipboard-trigger').attributes('role')).toBeUndefined()
  })
})

describe('commands', () => {
  it('handles keys safely and closes once', async () => {
    const selected: string[] = []
    const commands = [
      { title: 'Alpha', group: 'All', handler: () => selected.push('alpha') },
      { title: 'Beta', shortcut: 'g', handler: () => selected.push('beta') },
    ]
    const wrapper: any = mount(Commands, {
      ...withTransitions,
      props: {
        'open': true,
        commands,
        'search': '',
        'onUpdate:search': (value: string) => wrapper.setProps({ search: value }),
        'onUpdate:open': (value: boolean) => wrapper.setProps({ open: value }),
      },
    })
    await settle()

    const input = document.querySelector('.vui-commands-input input') as HTMLInputElement
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.hasAttribute('autofocus')).toBe(false)
    expect(document.getElementById(input.getAttribute('aria-activedescendant')!)).not.toBeNull()

    // A group named "All" does not collide with the "all groups" filter
    expect([...document.querySelectorAll('.vui-commands-group-buttons button')].map(button => button.textContent?.trim())).toEqual(['All', 'All', 'Other'])

    input.focus()
    pressKey(input, 'g')
    expect(selected).toEqual([])

    await wrapper.setProps({ search: 'zzz' })
    await settle()
    pressKey(input, 'Enter')
    expect(selected).toEqual([])

    await wrapper.setProps({ search: 'Beta' })
    await settle()
    pressKey(input, 'Enter')
    await settle()
    expect(selected).toEqual(['beta'])
    expect(wrapper.props('open')).toBe(false)
    expect(wrapper.emitted('close')).toHaveLength(1)

    pressKey(document, 'Escape')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('popout hover', () => {
  it('stays open while a context menu inside it is open', async () => {
    const App = defineComponent({
      render: () => h(PopoutHover, { enterDelay: 0, leaveDelay: 0 }, {
        trigger: () => h('button', { class: 'trigger' }, 'Trigger'),
        default: () => h(ContextMenu, null, {
          menu: () => h(DropdownItem, { class: 'menu-item' }, () => 'Item'),
          default: () => h('div', { class: 'target' }, 'target'),
        }),
      }),
    })
    const wrapper = mount(App, withTransitions)
    await settle()

    wrapper.get('.trigger').element.parentElement!.dispatchEvent(new MouseEvent('mouseenter'))
    await settle()
    const target = document.querySelector('.target')!
    expect(target).not.toBeNull()

    target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 20, button: 2 }))
    await settle()
    // Focus moved into the teleported menu, and the pointer follows it
    expect(document.activeElement?.textContent?.trim()).toBe('Item')
    target.closest('.vui-popout')!.dispatchEvent(new MouseEvent('mouseleave'))
    await settle()
    expect(document.querySelector('.target')).not.toBeNull()
    expect(document.querySelector('.menu-item')).not.toBeNull()

    // Closing the menu with the pointer and focus outside closes both
    pressKey(document.activeElement!, 'Escape')
    await settle()
    expect(document.querySelector('.menu-item')).toBeNull()
    expect(document.querySelector('.target')).toBeNull()
    wrapper.unmount()
  })
})
