import type { Component, ComponentPublicInstance, ComputedRef, InjectionKey, MaybeRefOrGetter, Ref, Slot, VNode } from 'vue'
import type { PopoutVirtualElement } from '../../lib/types'
import { unrefElement } from '@vueuse/core'
import { computed, inject, onScopeDispose, provide, shallowRef, toValue, unref, watch } from 'vue'
import { isTypingTarget } from '../../lib/keys'
import { POPOUT_KEY } from '../../lib/popout'

//
// Items

/**
 * Passed to item handlers and item getters. Describes where and how the menu
 * was opened.
 */
export interface ContextMenuContext {
  /**
   * The event which opened the menu. `null` when it was opened with `open()`
   * without an event.
   */
  event: MouseEvent | PointerEvent | null
  /**
   * The element which was right-clicked, or the element the menu was opened from
   */
  target: Element
  /**
   * Text selected on the page when the menu opened, an empty string otherwise
   */
  selection: string
  /**
   * Closes the menu and returns focus to where it was
   */
  close: () => void
}

interface ContextMenuItemBase {
  /**
   * Stable identifier. An item of an inner scope replaces an item of an outer
   * scope with the same `id`.
   */
  id?: string
  label: string
  /**
   * Icon component, e.g. `IconTrash`, or a rendered VNode
   */
  icon?: Component | VNode
  disabled?: boolean
  /**
   * Leaves the item out of the menu
   */
  hidden?: boolean
}

interface ContextMenuActivatable extends ContextMenuItemBase {
  /**
   * Shortcut hint shown next to the label, e.g. `Ctrl+C`. It is display only,
   * the shortcut has to be handled elsewhere.
   */
  shortcut?: string
  /**
   * Highlights a destructive action
   */
  danger?: boolean
  /**
   * Keeps the menu open after the item is activated
   */
  keepOpen?: boolean
}

/**
 * A button running `onSelect`
 */
export interface ContextMenuAction extends ContextMenuActivatable {
  type?: never
  onSelect: (_context: ContextMenuContext) => void
  href?: never
  to?: never
  as?: never
  items?: never
}

interface ContextMenuLinkBase extends ContextMenuActivatable {
  type?: never
  /**
   * Where the link opens. `_blank` links get `rel="noopener"`.
   */
  target?: '_self' | '_blank'
  /**
   * Downloads the linked file, optionally under the given file name
   */
  download?: boolean | string
  /**
   * Runs before the navigation, e.g. for analytics
   */
  onSelect?: (_context: ContextMenuContext) => void
  items?: never
}

/**
 * A link. Either a plain `href`, or a router link given its component and `to`,
 * e.g. `{ to: '/settings', as: RouterLink }`.
 */
export type ContextMenuLink = ContextMenuLinkBase & (
  | { href: string, to?: never, as?: never }
  | { to: string | object, as: Component, href?: never }
)

/**
 * An item opening a nested menu
 */
export interface ContextMenuSubmenu extends ContextMenuItemBase {
  type?: never
  items: ContextMenuItem[]
  onSelect?: never
  href?: never
  to?: never
  as?: never
}

/**
 * A toggle. `onSelect` receives the new value.
 */
export interface ContextMenuCheckbox extends ContextMenuActivatable {
  type: 'checkbox'
  checked: boolean
  onSelect: (_checked: boolean, _context: ContextMenuContext) => void
}

/**
 * One option of a choice. Radio items between two separators form a group.
 */
export interface ContextMenuRadio extends ContextMenuActivatable {
  type: 'radio'
  checked: boolean
  onSelect: (_context: ContextMenuContext) => void
}

export interface ContextMenuSeparator {
  type: 'separator'
  id?: string
  hidden?: boolean
}

/**
 * A heading, e.g. above a group of radio items
 */
export interface ContextMenuLabel {
  type: 'label'
  label: string
  id?: string
  hidden?: boolean
}

/**
 * Renders any component inside the menu, e.g. a row of quick reactions. The
 * component receives the `context` prop.
 */
export interface ContextMenuCustom {
  type: 'custom'
  component: Component
  props?: Record<string, unknown>
  id?: string
  hidden?: boolean
}

export type ContextMenuItem
  = | ContextMenuAction
    | ContextMenuLink
    | ContextMenuSubmenu
    | ContextMenuCheckbox
    | ContextMenuRadio
    | ContextMenuSeparator
    | ContextMenuLabel
    | ContextMenuCustom

/**
 * The items of a scope. A getter is called when the menu opens and stays
 * reactive while it is open.
 */
export type ContextMenuItems
  = | ContextMenuItem[]
    | Ref<ContextMenuItem[]>
    | ((_context: ContextMenuContext) => ContextMenuItem[])

/**
 * An item together with its kind, so templates can narrow on `kind`
 */
export type ContextMenuEntry
  = | { kind: 'action', key: string, item: ContextMenuAction }
    | { kind: 'link', key: string, item: ContextMenuLink }
    | { kind: 'submenu', key: string, item: ContextMenuSubmenu }
    | { kind: 'checkbox', key: string, item: ContextMenuCheckbox }
    | { kind: 'radio', key: string, item: ContextMenuRadio }
    | { kind: 'separator', key: string, item: ContextMenuSeparator }
    | { kind: 'label', key: string, item: ContextMenuLabel }
    | { kind: 'custom', key: string, item: ContextMenuCustom }

export function toEntry(item: ContextMenuItem, index: number): ContextMenuEntry {
  const key = item.id === undefined ? `index:${index}` : `id:${item.id}`

  switch (item.type) {
    case 'checkbox':
      return { kind: 'checkbox', key, item }
    case 'radio':
      return { kind: 'radio', key, item }
    case 'separator':
      return { kind: 'separator', key, item }
    case 'label':
      return { kind: 'label', key, item }
    case 'custom':
      return { kind: 'custom', key, item }
  }

  if (item.items)
    return { kind: 'submenu', key, item: item as ContextMenuSubmenu }
  if (item.href !== undefined || item.to !== undefined)
    return { kind: 'link', key, item: item as ContextMenuLink }
  return { kind: 'action', key, item: item as ContextMenuAction }
}

/**
 * Leaves out hidden items, plus separators which would end up at the start,
 * at the end or next to each other
 */
export function tidyItems(items: ContextMenuItem[]): ContextMenuItem[] {
  const result: ContextMenuItem[] = []
  for (const item of items) {
    if (item.hidden)
      continue
    if (item.type === 'separator' && (result.length === 0 || result.at(-1)?.type === 'separator'))
      continue
    result.push(item)
  }
  if (result.at(-1)?.type === 'separator')
    result.pop()
  return result
}

//
// Scopes

export interface UseContextMenuOptions {
  /**
   * Label shown above the items of this scope
   */
  title?: MaybeRefOrGetter<string | undefined>
  /**
   * The scope adds no items. Items of parent scopes are still shown.
   */
  disabled?: MaybeRefOrGetter<boolean | undefined>
  /**
   * Set to `false` to leave out the items of parent scopes
   *
   * @default true
   */
  inherit?: MaybeRefOrGetter<boolean | undefined>
  /**
   * Opens the menu on text fields and contenteditable elements too. By
   * default the browser's menu (paste, spellcheck) is shown there.
   */
  editable?: MaybeRefOrGetter<boolean | undefined>
  /**
   * How long a touch has to be held to open the menu, in milliseconds
   *
   * @default 500
   */
  longPressDelay?: MaybeRefOrGetter<number | undefined>
}

export interface UseContextMenuReturn {
  /**
   * Whether the menu is open and includes the items of this scope
   */
  isOpen: ComputedRef<boolean>
  /**
   * Opens the menu with the items of this scope and its parents.
   *
   * - `MouseEvent`, e.g. from a button click: anchored to the clicked element
   * - `HTMLElement`: anchored to the element
   * - `{ x, y }`: at a position in the viewport
   * - nothing: anchored to the scope element
   *
   * Calling it again from the same element closes the menu.
   */
  open: (_at?: MouseEvent | HTMLElement | { x: number, y: number }) => void
  /**
   * Closes the menu, if it includes the items of this scope
   */
  close: () => void
}

/**
 * @internal
 */
export interface ContextMenuScope {
  id: number
  depth: number
  parent: ContextMenuScope | null
  root: ContextMenuScope
  /**
   * Only root `<ContextMenu>` components render a menu
   */
  isHost: boolean
  element: () => HTMLElement | null
  items: ContextMenuItems | undefined
  options: UseContextMenuOptions
  /**
   * The `#menu` slot of a `<ContextMenu>`
   */
  slot: () => Slot | undefined
  popout: { openChildren: Ref<number> } | null
}

export interface ContextMenuSection {
  key: number
  title?: string
  items: ContextMenuItem[]
  slot?: Slot
}

/**
 * @internal
 */
export interface ActiveContextMenu {
  id: number
  origin: ContextMenuScope
  context: ContextMenuContext
  anchor: PopoutVirtualElement | HTMLElement
  /**
   * Set when opened from an element, e.g. a "more actions" button
   */
  anchorElement: HTMLElement | null
  returnFocusTo: HTMLElement | null
}

const SCOPE_KEY = Symbol('vui-context-menu-scope') as InjectionKey<ContextMenuScope>

// Attribute of popups belonging to the context menu (the menu, submenus and
// the drawer). Right-clicking inside them shows the browser's menu.
export const CONTEXT_MENU_POPUP_ATTR = 'data-vui-context-menu-popup'
const SCOPE_ATTR = 'data-vui-context-menu'
const OPEN_ATTR = 'data-vui-context-open'

const registry = new WeakMap<Element, Set<ContextMenuScope>>()
let scopeCount = 0
let openCount = 0

/**
 * Only one context menu is ever open
 *
 * @internal
 */
export const activeContextMenu = shallowRef<ActiveContextMenu | null>(null)

function evaluateItems(source: ContextMenuItems | undefined, context: ContextMenuContext): ContextMenuItem[] {
  const value = typeof source === 'function' ? source(context) : unref(source)
  return value ?? []
}

/**
 * The scopes contributing to a menu opened in `origin`, innermost first
 */
function getChain(origin: ContextMenuScope): ContextMenuScope[] {
  const chain: ContextMenuScope[] = []
  for (let scope: ContextMenuScope | null = origin; scope; scope = scope.parent) {
    if (toValue(scope.options.disabled))
      continue
    chain.push(scope)
    if (toValue(scope.options.inherit) === false)
      break
  }
  return chain
}

/**
 * Collects the sections of a menu opened in `origin`. Inner scopes come first
 * and override items of outer scopes with the same `id`.
 *
 * @internal
 */
export function resolveSections(origin: ContextMenuScope, context: ContextMenuContext): ContextMenuSection[] {
  const seen = new Set<string>()
  const sections: ContextMenuSection[] = []

  for (const scope of getChain(origin)) {
    const items = tidyItems(evaluateItems(scope.items, context).filter((item) => {
      if (item.id === undefined)
        return true
      if (seen.has(item.id))
        return false
      seen.add(item.id)
      return true
    }))
    const slot = scope.slot()

    if (items.length === 0 && !slot)
      continue

    sections.push({ key: scope.id, title: toValue(scope.options.title), items, slot })
  }

  return sections
}

function isInScope(scope: ContextMenuScope, origin: ContextMenuScope | undefined): boolean {
  for (let current = origin ?? null; current; current = current.parent) {
    if (current === scope)
      return true
  }
  return false
}

/**
 * Finds the innermost scope on the path of an event
 */
function findOrigin(event: Event): ContextMenuScope | null {
  for (const node of event.composedPath()) {
    if (!(node instanceof Element))
      continue
    const scopes = registry.get(node)
    if (!scopes?.size)
      continue
    // Several scopes on one element: the one deepest in the component tree
    return [...scopes].reduce((a, b) => (b.depth > a.depth ? b : a))
  }
  return null
}

function isInsidePopup(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest(`[${CONTEXT_MENU_POPUP_ATTR}]`)
}

/**
 * A position which follows the element it was taken from, so the menu stays
 * in place relative to content inside scrolled containers
 */
function pointAnchor(element: Element, x: number, y: number): PopoutVirtualElement {
  const start = element.getBoundingClientRect()
  const offsetX = x - start.left
  const offsetY = y - start.top
  let last = { x, y }

  return {
    contextElement: element,
    getBoundingClientRect() {
      if (element.isConnected) {
        const rect = element.getBoundingClientRect()
        last = { x: rect.left + offsetX, y: rect.top + offsetY }
      }
      return { x: last.x, y: last.y, left: last.x, top: last.y, right: last.x, bottom: last.y, width: 0, height: 0, toJSON: () => last } as DOMRect
    },
  }
}

interface OpenOptions {
  event: MouseEvent | PointerEvent | null
  target: Element
  anchor: PopoutVirtualElement | HTMLElement
  anchorElement?: HTMLElement | null
}

function getSelectionText(): string {
  return typeof window === 'undefined' ? '' : (window.getSelection()?.toString() ?? '')
}

/**
 * Opens the menu of a scope. Returns false when there is nothing to show, so
 * the browser's own menu can open instead.
 */
function openMenu(origin: ContextMenuScope, options: OpenOptions): boolean {
  if (!origin.root.isHost)
    return false

  const previous = activeContextMenu.value
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null

  const context: ContextMenuContext = {
    event: options.event,
    target: options.target,
    selection: getSelectionText(),
    close: () => {
      if (activeContextMenu.value?.context === context)
        closeContextMenu(true)
    },
  }

  if (resolveSections(origin, context).length === 0)
    return false

  activeContextMenu.value = {
    id: ++openCount,
    origin,
    context,
    anchor: options.anchor,
    anchorElement: options.anchorElement ?? null,
    // Opening a menu while another one is focused returns focus to where it
    // was before the first one opened
    returnFocusTo: options.anchorElement ?? (isInsidePopup(focused) ? previous?.returnFocusTo ?? null : focused),
  }

  return true
}

/**
 * Closes the open context menu
 *
 * @internal
 */
export function closeContextMenu(returnFocus = false): void {
  const active = activeContextMenu.value
  if (!active)
    return

  activeContextMenu.value = null

  if (returnFocus && active.returnFocusTo?.isConnected)
    active.returnFocusTo.focus({ preventScroll: true })
}

//
// Document listeners, shared by every menu

function onContextMenu(event: MouseEvent): void {
  cancelLongPress()

  // Right-clicking inside the open menu is left to the browser
  if (isInsidePopup(event.target))
    return

  // Any other right-click closes the open menu, also when the browser's menu
  // opens instead
  closeContextMenu()

  if (event.defaultPrevented || event.shiftKey || !(event.target instanceof Element))
    return

  const target = event.target
  const origin = findOrigin(event)
  if (!origin)
    return

  if (isTypingTarget(target) && !toValue(origin.options.editable))
    return

  // Opened with the keyboard (Shift+F10 or the Menu key): there is no pointer
  // position, so the menu opens below the focused element
  const isKeyboard = event.button !== 2 && event.clientX === 0 && event.clientY === 0
  const rect = target.getBoundingClientRect()
  const anchor = isKeyboard
    ? pointAnchor(target, rect.left, rect.bottom)
    : pointAnchor(target, event.clientX, event.clientY)

  if (openMenu(origin, { event, target, anchor }))
    event.preventDefault()
}

//
// Long-press for touch devices. iOS Safari never fires `contextmenu`.

const LONG_PRESS_TOLERANCE = 10
let longPressTimer: ReturnType<typeof setTimeout> | undefined
let longPressStart: { x: number, y: number } | null = null

function cancelLongPress(): void {
  clearTimeout(longPressTimer)
  longPressStart = null
}

function onPointerDown(event: PointerEvent): void {
  if (event.pointerType !== 'touch' || isInsidePopup(event.target) || !(event.target instanceof Element))
    return

  const target = event.target
  const origin = findOrigin(event)
  if (!origin || (isTypingTarget(target) && !toValue(origin.options.editable)))
    return

  cancelLongPress()
  const start = { x: event.clientX, y: event.clientY }
  longPressStart = start
  longPressTimer = setTimeout(() => {
    longPressStart = null
    if (openMenu(origin, { event, target, anchor: pointAnchor(target, start.x, start.y) }))
      suppressNextClick()
  }, toValue(origin.options.longPressDelay) ?? 500)
}

function onPointerMove(event: PointerEvent): void {
  if (!longPressStart)
    return
  if (Math.abs(event.clientX - longPressStart.x) > LONG_PRESS_TOLERANCE || Math.abs(event.clientY - longPressStart.y) > LONG_PRESS_TOLERANCE)
    cancelLongPress()
}

// Releasing a long-press can fire a click, which would immediately close the
// menu again (click outside) or activate whatever is underneath the finger
function suppressNextClick(): void {
  const handler = (event: MouseEvent): void => {
    event.preventDefault()
    event.stopPropagation()
  }
  window.addEventListener('click', handler, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', handler, { capture: true }), 800)
}

let listenerCount = 0

/**
 * Hosts install the listeners while mounted
 *
 * @internal
 */
export function installContextMenuListeners(): () => void {
  if (listenerCount++ === 0) {
    document.addEventListener('contextmenu', onContextMenu)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('pointermove', onPointerMove)
    document.addEventListener('pointerup', cancelLongPress)
    document.addEventListener('pointercancel', cancelLongPress)
  }

  let installed = true
  return () => {
    if (!installed)
      return
    installed = false
    if (--listenerCount === 0) {
      cancelLongPress()
      document.removeEventListener('contextmenu', onContextMenu)
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerup', cancelLongPress)
      document.removeEventListener('pointercancel', cancelLongPress)
    }
  }
}

/**
 * Marks the element the open menu was opened in, for styling
 *
 * @internal
 */
export function setOpenAttribute(scope: ContextMenuScope, open: boolean): void {
  const el = scope.element()
  if (!el)
    return
  if (open)
    el.setAttribute(OPEN_ATTR, '')
  else
    el.removeAttribute(OPEN_ATTR)
}

function register(el: HTMLElement, scope: ContextMenuScope): void {
  const scopes = registry.get(el) ?? new Set()
  scopes.add(scope)
  registry.set(el, scopes)
  el.setAttribute(SCOPE_ATTR, '')
}

function unregister(el: HTMLElement, scope: ContextMenuScope): void {
  const scopes = registry.get(el)
  if (!scopes)
    return
  scopes.delete(scope)
  if (scopes.size === 0) {
    registry.delete(el)
    el.removeAttribute(SCOPE_ATTR)
  }
}

type ScopeTarget = MaybeRefOrGetter<HTMLElement | ComponentPublicInstance | null | undefined>

/**
 * Used by `<ContextMenu>`, which also renders the menu when it is the
 * outermost scope
 *
 * @internal
 */
export function createContextMenuScope(
  target: ScopeTarget,
  items: ContextMenuItems | undefined,
  options: UseContextMenuOptions,
  internal: { slot?: () => Slot | undefined, host?: boolean } = {},
): UseContextMenuReturn & { scope: ContextMenuScope } {
  const parent = inject(SCOPE_KEY, null)

  if (!parent && !internal.host)
    console.warn('[useContextMenu] must be used inside a <ContextMenu>. Wrap your app (or the area using it) in a <ContextMenu> once.')

  const element = computed(() => (unrefElement(toValue(target) as HTMLElement | ComponentPublicInstance | null | undefined) as HTMLElement | null | undefined) ?? null)

  const scope = {
    id: ++scopeCount,
    depth: parent ? parent.depth + 1 : 0,
    parent,
    isHost: !parent && !!internal.host,
    element: () => element.value,
    items,
    options,
    slot: internal.slot ?? (() => undefined),
    popout: inject(POPOUT_KEY, null),
  } as ContextMenuScope
  scope.root = parent?.root ?? scope

  provide(SCOPE_KEY, scope)

  watch(element, (el, previous) => {
    if (previous)
      unregister(previous, scope)
    if (el)
      register(el, scope)
  }, { immediate: true, flush: 'post' })

  onScopeDispose(() => {
    if (element.value)
      unregister(element.value, scope)
    if (isInScope(scope, activeContextMenu.value?.origin))
      closeContextMenu()
  })

  const isOpen = computed(() => isInScope(scope, activeContextMenu.value?.origin))

  function open(at?: MouseEvent | HTMLElement | { x: number, y: number }): void {
    const scopeElement = element.value

    if (at && !(at instanceof MouseEvent) && !(at instanceof HTMLElement)) {
      const anchorTarget = scopeElement ?? document.body
      openMenu(scope, { event: null, target: anchorTarget, anchor: pointAnchor(anchorTarget, at.x, at.y) })
      return
    }

    const event = at instanceof MouseEvent ? at : null
    const eventElement = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null
    const anchorElement = (at instanceof HTMLElement ? at : eventElement) ?? scopeElement

    if (!anchorElement)
      return

    // Toggles, e.g. clicking a "more actions" button twice
    if (activeContextMenu.value?.anchorElement === anchorElement) {
      closeContextMenu(true)
      return
    }

    openMenu(scope, { event, target: anchorElement, anchor: anchorElement, anchorElement })
  }

  function close(): void {
    if (isOpen.value)
      closeContextMenu(true)
  }

  return { isOpen, open, close, scope }
}

/**
 * Adds items to the context menu of an element. Right-clicking inside it
 * shows its items together with the items of every `<ContextMenu>` or
 * `useContextMenu` it is placed in, innermost first.
 *
 * Has to be used inside a `<ContextMenu>`, which renders the menu.
 *
 * @example
 * const el = useTemplateRef('el')
 * const { isOpen, open } = useContextMenu(el, ctx => [
 *   { label: 'Reply', icon: IconArrowBendUpLeft, onSelect: reply },
 *   { label: 'Delete', icon: IconTrash, danger: true, onSelect: remove },
 * ], { title: 'Message' })
 */
export function useContextMenu(target: ScopeTarget, items: ContextMenuItems, options: UseContextMenuOptions = {}): UseContextMenuReturn {
  const { isOpen, open, close } = createContextMenuScope(target, items, options)
  return { isOpen, open, close }
}
