<script setup lang="ts">
import type { Slot } from 'vue'
import type { ContextMenuContext, ContextMenuItems } from './contextMenu'
import { unref, useTemplateRef } from 'vue'
import { createContextMenuScope } from './contextMenu'
import ContextMenuHost from './ContextMenuHost.vue'
import './context-menu.scss'

interface Props {
  /**
   * Items shown when right-clicking inside this element, together with the
   * items of every `<ContextMenu>` or `useContextMenu` it is placed in
   */
  items?: ContextMenuItems
  /**
   * Label shown above the items of this menu
   */
  title?: string
  /**
   * Adds no items. Items of parent menus are still shown, the browser's menu
   * opens when there are none.
   */
  disabled?: boolean
  /**
   * Set to `false` to leave out the items of parent menus
   */
  inherit?: boolean
  /**
   * Opens the menu on text fields and contenteditable elements too. By
   * default the browser's menu (paste, spellcheck) is shown there.
   */
  editable?: boolean
  /**
   * How long a touch has to be held to open the menu, in milliseconds.
   * iOS Safari never fires `contextmenu`, so a long-press is detected manually.
   */
  longPressDelay?: number
  /**
   * Always use the floating menu, also on touch phones. Applies to the
   * outermost `<ContextMenu>` only, which renders the menu.
   */
  noMobileDrawer?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  inherit: true,
  longPressDelay: 500,
})

const slots = defineSlots<{
  default?: () => unknown
  /**
   * Custom content shown in the menu, below the `items` of this menu
   */
  menu?: (_props: { close: () => void, context: ContextMenuContext }) => unknown
}>()

const element = useTemplateRef<HTMLElement>('contextEl')

const { scope, isOpen, open, close } = createContextMenuScope(
  element,
  (context) => {
    const source = props.items
    return (typeof source === 'function' ? source(context) : unref(source)) ?? []
  },
  {
    title: () => props.title,
    disabled: () => props.disabled,
    inherit: () => props.inherit,
    editable: () => props.editable,
    longPressDelay: () => props.longPressDelay,
  },
  {
    slot: () => slots.menu as Slot | undefined,
    host: true,
  },
)

defineExpose({
  open,
  close,
  isOpen,
})
</script>

<template>
  <div ref="contextEl" class="vui-context-menu">
    <slot />
    <ContextMenuHost v-if="scope.isHost" :root="scope" :no-mobile-drawer="noMobileDrawer" />
  </div>
</template>
