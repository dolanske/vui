<script setup lang="ts">
import type { ContextMenuContext, ContextMenuEntry, ContextMenuItem, ContextMenuSubmenu } from './contextMenu'
import { IconCaretRight, IconCheck } from '@iconify-prerendered/vue-ph'
import { computed } from 'vue'
import { formatShortcut, toAriaKeyshortcuts } from '../../lib/keys'
import { createMenuKeydownHandler, openSubmenuFromKeyboard } from '../../lib/menu'
import Divider from '../Divider/Divider.vue'
import DropdownItem from '../Dropdown/DropdownItem.vue'
import DropdownTitle from '../Dropdown/DropdownTitle.vue'
import PopoutHover from '../Popout/PopoutHover.vue'
import { CONTEXT_MENU_POPUP_ATTR, tidyItems, toEntry } from './contextMenu'

const props = defineProps<{
  items: ContextMenuItem[]
  context: ContextMenuContext
  /**
   * Inside the mobile drawer submenus replace the list instead of opening
   * next to it, and shortcut hints are hidden
   */
  drawer?: boolean
}>()

const emit = defineEmits<{
  drill: [item: ContextMenuSubmenu]
}>()

const entries = computed(() => tidyItems(props.items).map(toEntry))

type ActivatableEntry = Extract<ContextMenuEntry, { kind: 'action' | 'link' | 'checkbox' | 'radio' }>

function select(entry: ActivatableEntry): void {
  switch (entry.kind) {
    case 'action':
    case 'link':
    case 'radio':
      entry.item.onSelect?.(props.context)
      break
    case 'checkbox':
      entry.item.onSelect(!entry.item.checked, props.context)
      break
  }
}

function shortcutHint(shortcut: string | undefined): string | undefined {
  return shortcut && !props.drawer ? formatShortcut(shortcut) : undefined
}

function linkAttrs(entry: Extract<ContextMenuEntry, { kind: 'link' }>) {
  const { item } = entry
  return {
    href: item.href,
    as: item.as,
    to: item.to,
    target: item.target,
    rel: item.target === '_blank' ? 'noopener' : undefined,
    download: item.download === true ? '' : (item.download || undefined),
  }
}

// Submenus are teleported, so they handle their own keyboard navigation
const navigate = createMenuKeydownHandler(event => event.currentTarget as HTMLElement)

function onSubmenuKeydown(event: KeyboardEvent): void {
  if (openSubmenuFromKeyboard(event, event.currentTarget as HTMLElement))
    return
  navigate(event)
}

const popupAttrs = { [CONTEXT_MENU_POPUP_ATTR]: '' }
</script>

<template>
  <template v-for="entry in entries" :key="entry.key">
    <Divider v-if="entry.kind === 'separator'" />

    <DropdownTitle v-else-if="entry.kind === 'label'">
      {{ entry.item.label }}
    </DropdownTitle>

    <component
      :is="entry.item.component"
      v-else-if="entry.kind === 'custom'"
      v-bind="entry.item.props"
      :context
    />

    <!-- Drawer: submenus replace the list -->
    <DropdownItem
      v-else-if="entry.kind === 'submenu' && drawer"
      keep-open
      aria-haspopup="menu"
      :disabled="entry.item.disabled"
      @click="emit('drill', entry.item)"
    >
      <template #icon>
        <component :is="entry.item.icon" v-if="entry.item.icon" />
      </template>
      {{ entry.item.label }}
      <template #iconEnd>
        <IconCaretRight />
      </template>
    </DropdownItem>

    <PopoutHover
      v-else-if="entry.kind === 'submenu'"
      placement="right-start"
      :offset="4"
      :disabled="entry.item.disabled"
      v-bind="popupAttrs"
    >
      <template #trigger>
        <DropdownItem
          keep-open
          aria-haspopup="menu"
          :disabled="entry.item.disabled"
        >
          <template #icon>
            <component :is="entry.item.icon" v-if="entry.item.icon" />
          </template>
          {{ entry.item.label }}
          <template #iconEnd>
            <IconCaretRight />
          </template>
        </DropdownItem>
      </template>
      <div
        class="vui-dropdown"
        role="menu"
        aria-orientation="vertical"
        :aria-label="entry.item.label"
        @keydown="onSubmenuKeydown"
      >
        <ContextMenuEntries :items="entry.item.items" :context />
      </div>
    </PopoutHover>

    <DropdownItem
      v-else-if="entry.kind === 'checkbox' || entry.kind === 'radio'"
      :role="entry.kind === 'checkbox' ? 'menuitemcheckbox' : 'menuitemradio'"
      :aria-checked="String(entry.item.checked)"
      :aria-keyshortcuts="entry.item.shortcut ? toAriaKeyshortcuts(entry.item.shortcut) : undefined"
      :disabled="entry.item.disabled"
      :danger="entry.item.danger"
      :keep-open="entry.item.keepOpen"
      @click="select(entry)"
    >
      <template #icon>
        <IconCheck :style="{ visibility: entry.item.checked ? undefined : 'hidden' }" />
      </template>
      {{ entry.item.label }}
      <template v-if="shortcutHint(entry.item.shortcut)" #hint>
        {{ shortcutHint(entry.item.shortcut) }}
      </template>
    </DropdownItem>

    <DropdownItem
      v-else-if="entry.kind === 'link'"
      v-bind="linkAttrs(entry)"
      :aria-keyshortcuts="entry.item.shortcut ? toAriaKeyshortcuts(entry.item.shortcut) : undefined"
      :disabled="entry.item.disabled"
      :danger="entry.item.danger"
      :keep-open="entry.item.keepOpen"
      @click="select(entry)"
    >
      <template #icon>
        <component :is="entry.item.icon" v-if="entry.item.icon" />
      </template>
      {{ entry.item.label }}
      <template v-if="shortcutHint(entry.item.shortcut)" #hint>
        {{ shortcutHint(entry.item.shortcut) }}
      </template>
    </DropdownItem>

    <DropdownItem
      v-else
      :aria-keyshortcuts="entry.item.shortcut ? toAriaKeyshortcuts(entry.item.shortcut) : undefined"
      :disabled="entry.item.disabled"
      :danger="entry.item.danger"
      :keep-open="entry.item.keepOpen"
      @click="select(entry)"
    >
      <template #icon>
        <component :is="entry.item.icon" v-if="entry.item.icon" />
      </template>
      {{ entry.item.label }}
      <template v-if="shortcutHint(entry.item.shortcut)" #hint>
        {{ shortcutHint(entry.item.shortcut) }}
      </template>
    </DropdownItem>
  </template>
</template>
