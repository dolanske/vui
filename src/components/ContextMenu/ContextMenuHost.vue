<script setup lang="ts">
import type { FunctionalComponent, Slot } from 'vue'
import type { ContextMenuScope, ContextMenuSubmenu } from './contextMenu'
import { IconCaretLeft } from '@iconify-prerendered/vue-ph'
import { createReusableTemplate } from '@vueuse/core'
import { computed, nextTick, onMounted, onUnmounted, provide, ref, useId, useTemplateRef, watch } from 'vue'
import { useInputCapabilities } from '../../lib/media'
import { createMenuKeydownHandler, focusInitialItem, MENU_KEY, openSubmenuFromKeyboard } from '../../lib/menu'
import { viewport } from '../../lib/viewport'
import Divider from '../Divider/Divider.vue'
import Drawer from '../Drawer/Drawer.vue'
import DropdownItem from '../Dropdown/DropdownItem.vue'
import DropdownTitle from '../Dropdown/DropdownTitle.vue'
import Popout from '../Popout/Popout.vue'
import { activeContextMenu, closeContextMenu, CONTEXT_MENU_POPUP_ATTR, installContextMenuListeners, resolveSections, setOpenAttribute } from './contextMenu'
import ContextMenuEntries from './ContextMenuEntries.vue'

const props = defineProps<{
  /**
   * The outermost scope. This host renders menus opened anywhere inside it.
   */
  root: ContextMenuScope
  noMobileDrawer?: boolean
}>()

const menuId = useId()
const popout = useTemplateRef<InstanceType<typeof Popout>>('popoutRef')
const drawerMenu = useTemplateRef<HTMLElement>('drawerMenuRef')

const active = computed(() => activeContextMenu.value?.origin.root === props.root ? activeContextMenu.value : null)

const sections = computed(() => active.value ? resolveSections(active.value.origin, active.value.context) : [])

// Every item got hidden while the menu was open
watch(sections, (value) => {
  if (active.value && value.length === 0)
    closeContextMenu()
})

const { coarsePointer } = useInputCapabilities()
const useDrawer = computed(() => viewport.s && coarsePointer.value && !props.noMobileDrawer)

// Mobile drawer: submenus replace the list
const drillPath = ref<ContextMenuSubmenu[]>([])
const currentSubmenu = computed(() => drillPath.value.at(-1))

let uninstall: (() => void) | undefined
onMounted(() => uninstall = installContextMenuListeners())
onUnmounted(() => uninstall?.())

// Items close the menu, also inside teleported submenus
provide(MENU_KEY, {
  close: (returnFocus = true) => closeContextMenu(returnFocus),
})

// Side effects of an open menu, undone when it closes or another one opens
watch(active, (value, _, onCleanup) => {
  if (!value)
    return

  const { origin, anchorElement } = value
  setOpenAttribute(origin, true)

  // A popout (e.g. PopoutHover) containing the scope stays open while the
  // menu is open, even though the menu is rendered elsewhere
  if (origin.popout)
    origin.popout.openChildren.value++

  if (anchorElement) {
    anchorElement.setAttribute('aria-haspopup', 'menu')
    anchorElement.setAttribute('aria-expanded', 'true')
    if (!useDrawer.value)
      anchorElement.setAttribute('aria-controls', menuId)
  }

  onCleanup(() => {
    setOpenAttribute(origin, false)
    if (origin.popout)
      origin.popout.openChildren.value--
    if (anchorElement) {
      anchorElement.setAttribute('aria-expanded', 'false')
      anchorElement.removeAttribute('aria-controls')
    }
  })
})

// Move focus into the menu so it can be operated with the keyboard
watch(() => active.value?.id, async (id) => {
  drillPath.value = []
  if (!id || useDrawer.value)
    return
  await nextTick()
  await nextTick()
  const el = popout.value?.el()
  if (el)
    focusInitialItem(el, 'first', false)
})

const navigate = createMenuKeydownHandler(event => event.currentTarget as HTMLElement)

function onMenuKeydown(event: KeyboardEvent) {
  if (openSubmenuFromKeyboard(event, event.currentTarget as HTMLElement))
    return
  navigate(event)
}

function isInsideHigherLayer(target: Element): boolean {
  const layerEl = target.closest<HTMLElement>('[data-vui-layer]')
  return !!layerEl && Number(layerEl.dataset.vuiLayer) > (popout.value?.layerIndex() ?? 0)
}

function onPopoutFocusout(event: FocusEvent) {
  const next = event.relatedTarget as HTMLElement | null
  const current = event.currentTarget as HTMLElement

  // The whole window lost focus (e.g. switching apps). Keep the menu open.
  if (!next && !document.hasFocus())
    return

  // Focus was dropped, e.g. plain content inside the menu was clicked. Pull it
  // back in for Escape and the arrow keys to keep working.
  if (!next) {
    requestAnimationFrame(() => {
      if (active.value && current.isConnected && (!document.activeElement || document.activeElement === document.body))
        current.focus({ preventScroll: true })
    })
    return
  }

  // Focus stayed inside, moved to a submenu, or to the button the menu was
  // opened from (clicking it again toggles the menu)
  if (current.contains(next) || isInsideHigherLayer(next) || active.value?.anchorElement?.contains(next))
    return

  closeContextMenu()
}

async function drill(item: ContextMenuSubmenu) {
  drillPath.value = [...drillPath.value, item]
  await nextTick()
  if (drawerMenu.value)
    focusInitialItem(drawerMenu.value, 'first', false)
}

function drillBack() {
  drillPath.value = drillPath.value.slice(0, -1)
}

const popupAttrs = { [CONTEXT_MENU_POPUP_ATTR]: '' }

// Renders the `#menu` slot of a scope inside this menu
const SlotOutlet: FunctionalComponent<{ content: Slot, contentProps: Record<string, unknown> }> = outlet => outlet.content(outlet.contentProps)
SlotOutlet.props = ['content', 'contentProps']

const [DefineSections, ReuseSections] = createReusableTemplate<{ drawer: boolean }>()
</script>

<template>
  <DefineSections v-slot="{ drawer }">
    <template v-if="active">
      <template v-for="(section, index) in sections" :key="section.key">
        <Divider v-if="index > 0" />
        <DropdownTitle v-if="section.title">
          {{ section.title }}
        </DropdownTitle>
        <ContextMenuEntries
          :items="section.items"
          :context="active.context"
          :drawer
          @drill="drill"
        />
        <SlotOutlet
          v-if="section.slot"
          :content="section.slot"
          :content-props="{ close: active.context.close, context: active.context }"
        />
      </template>
    </template>
  </DefineSections>

  <!-- Mobile: Drawer -->
  <Drawer
    v-if="useDrawer"
    :open="!!active"
    title="Menu"
    v-bind="popupAttrs"
    @close="closeContextMenu()"
  >
    <div
      ref="drawerMenuRef"
      class="vui-dropdown vui-context-menu-drawer"
      role="menu"
      aria-orientation="vertical"
      @keydown="navigate"
    >
      <template v-if="currentSubmenu && active">
        <DropdownItem keep-open @click="drillBack">
          <template #icon>
            <IconCaretLeft />
          </template>
          {{ currentSubmenu.label }}
        </DropdownItem>
        <Divider />
        <ContextMenuEntries
          :items="currentSubmenu.items"
          :context="active.context"
          drawer
          @drill="drill"
        />
      </template>
      <ReuseSections v-else :drawer="true" />
    </div>
  </Drawer>

  <!-- Desktop: Popout -->
  <Popout
    v-else
    :id="menuId"
    ref="popoutRef"
    :key="active?.id"
    :offset="2"
    :visible="!!active"
    :anchor="active?.anchor"
    class="vui-dropdown vui-context-menu-popup"
    :style="{ '--vui-dropdown-max-height': 'calc(100dvh - 16px)' }"
    fit-viewport
    role="menu"
    aria-orientation="vertical"
    placement="bottom-start"
    transition-name="none"
    tabindex="-1"
    close-on-escape
    v-bind="popupAttrs"
    @escape="closeContextMenu(true)"
    @click-outside="closeContextMenu()"
    @focusout="onPopoutFocusout"
    @keydown="onMenuKeydown"
  >
    <ReuseSections :drawer="false" />
  </Popout>
</template>
