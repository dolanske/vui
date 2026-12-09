# Context Menu

A menu which opens on right click, long-press or the Menu key. Any component can add items for its own area. Right-clicking shows the items of every area under the cursor in one menu, innermost first. In a chat app, right-clicking a message shows the message items, then the chat window items, then the app items. Right-clicking next to the message shows only the chat window and app items.

::context-menu-example{sourcePath="ContextMenu/ContextMenu.vue"}

```vue
<script setup lang="ts">
import type { ContextMenuItem } from '@dolanske/vui'
import { Card, ContextMenu } from '@dolanske/vui'
import { IconArrowBendUpLeft, IconSmiley, IconTrash } from '@iconify-prerendered/vue-ph'
import { ref } from 'vue'

const compact = ref(false)

function messageItems(message: Message): ContextMenuItem[] {
  return [
    { label: 'Reply', icon: IconArrowBendUpLeft, shortcut: 'R', onSelect: () => reply(message) },
    { label: 'React', icon: IconSmiley, items: ['👍', '❤️', '🎉'].map(emoji => ({ label: emoji, onSelect: () => react(message, emoji) })) },
    { type: 'separator' },
    { label: 'Delete', icon: IconTrash, danger: true, onSelect: () => remove(message) },
  ]
}

// A getter keeps `checked` up to date while the menu is open
function chatItems(): ContextMenuItem[] {
  return [
    { type: 'checkbox', label: 'Compact mode', checked: compact.value, keepOpen: true, onSelect: (value) => { compact.value = value } },
  ]
}
</script>

<template>
  <ContextMenu :items="chatItems" title="Chat">
    <Card>
      <ContextMenu
        v-for="message in messages"
        :key="message.id"
        :items="messageItems(message)"
        title="Message"
      >
        <p>{{ message.text }}</p>
      </ContextMenu>
    </Card>
  </ContextMenu>
</template>
```

::

### Scopes

Every `<ContextMenu>` and every [`useContextMenu`](#usecontextmenu) call is a scope: an area of the page with its own items. When the menu opens, it shows the scope under the cursor followed by each scope it is placed in, separated by dividers. Each section can have a `title`.

- Parent scopes are found through the component tree, so content teleported into a [Modal](/docs/components/modal) or [Drawer](/docs/components/drawer) still shows the items of the scopes around it.
- An item with an `id` replaces an item with the same `id` from a parent scope. For example, a message can override the page's "Copy" item.
- `:inherit="false"` leaves out the items of parent scopes. `disabled` removes the scope's own items, and parent items still show.
- When there is nothing to show, the browser's menu opens.

The outermost `<ContextMenu>` renders the menu, so wrap your app (or the part using context menus) in one, usually with app-wide items:

```vue
<template>
  <ContextMenu :items="[{ label: 'Reload', shortcut: 'Ctrl+R', onSelect: () => location.reload() }]">
    <RouterView />
  </ContextMenu>
</template>
```

### Items

Items are plain objects. Their kind follows from their keys, and TypeScript rejects combinations that do not make sense, like an item with both `onSelect` and `items`.

```ts
import type { ContextMenuItem } from '@dolanske/vui'
import { RouterLink } from 'vue-router'

const items: ContextMenuItem[] = [
  // Buttons
  { label: 'Reply', icon: IconArrowBendUpLeft, shortcut: 'R', onSelect: ctx => reply(ctx.target) },
  { label: 'Delete', icon: IconTrash, danger: true, disabled: !canDelete.value, onSelect: remove },

  // Links
  { label: 'Open in new tab', href: '/messages/1', target: '_blank' },
  { label: 'Download', href: file.url, download: file.name },
  { label: 'View profile', to: { name: 'user', params: { id } }, as: RouterLink },

  // Submenus
  { label: 'Move to', items: [
    { type: 'label', label: 'Channels' },
    { label: 'General', onSelect: () => move('general') },
  ] },

  // Toggles and choices
  { type: 'checkbox', label: 'Pinned', checked: pinned.value, onSelect: (value) => { pinned.value = value } },
  { type: 'radio', label: 'Newest first', checked: sort.value === 'new', onSelect: () => { sort.value = 'new' } },

  // Structure and custom content, the component receives the `context` prop
  { type: 'separator' },
  { type: 'label', label: 'Sort by' },
  { type: 'custom', component: QuickReactions, props: { messageId: 1 } },
]
```

`items` can be an array, a ref or a function. A function is called when the menu opens and receives the [context](#context), so items can depend on what was right-clicked. It also keeps the menu up to date while it is open, which is why toggles should use one.

| Kind      | Keys                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------ |
| Button    | `label` `onSelect(context)` `icon?` `shortcut?` `danger?` `disabled?` `keepOpen?`                                        |
| Link      | `label` and `href`, or `to` with `as` (e.g. `RouterLink`). `target?` `download?` `onSelect?` and the optional keys above |
| Submenu   | `label` `items` `icon?` `disabled?`                                                                                      |
| Checkbox  | `type: 'checkbox'` `label` `checked` `onSelect(checked, context)` and the optional button keys                           |
| Radio     | `type: 'radio'` `label` `checked` `onSelect(context)` and the optional button keys                                       |
| Separator | `type: 'separator'`                                                                                                      |
| Label     | `type: 'label'` `label`                                                                                                  |
| Custom    | `type: 'custom'` `component` `props?`                                                                                    |

Every item also accepts `id` and `hidden`. `icon` takes an icon component (`IconTrash`) or a VNode. `shortcut` is only a hint; it is shown next to the label (`⌘C` on macOS) and set as `aria-keyshortcuts`, but the shortcut itself has to be handled elsewhere.

#### Context

Item functions and handlers receive the context the menu was opened in.

| Name        | Type                               | Description                                                        |
| ----------- | ---------------------------------- | ------------------------------------------------------------------ |
| `event`     | `MouseEvent` `PointerEvent` `null` | The event which opened the menu                                    |
| `target`    | `Element`                          | The right-clicked element, or the element the menu was opened from |
| `selection` | `string`                           | Text selected on the page when the menu opened                     |
| `close`     | `() => void`                       | Closes the menu                                                    |

### useContextMenu

Adds items to an element without a wrapper. It has to be used inside a `<ContextMenu>`.

```vue
<script setup lang="ts">
import { useContextMenu } from '@dolanske/vui'
import { useTemplateRef } from 'vue'

const el = useTemplateRef('el')

const { isOpen, open } = useContextMenu(el, ctx => [
  { label: 'Reply', onSelect: () => reply(message) },
  { label: ctx.selection ? 'Copy selection' : 'Copy text', onSelect: () => copy(ctx.selection || message.text) },
], { title: 'Message' })
</script>

<template>
  <div ref="el" :class="{ highlighted: isOpen }">
    {{ message.text }}
    <!-- Opens the same menu, anchored to the button -->
    <button aria-label="More actions" @click="open">
      ⋯
    </button>
  </div>
</template>
```

For long lists, one scope on the list is enough. The context tells which row was right-clicked:

```ts
useContextMenu(listEl, (ctx) => {
  const id = ctx.target.closest<HTMLElement>('[data-message-id]')?.dataset.messageId
  return id ? messageItems(id) : []
})
```

| Name     | Type                                                   | Description                                                                                                                                   |
| -------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `isOpen` | `ComputedRef<boolean>`                                 | Whether the menu is open and includes this scope's items                                                                                      |
| `open`   | `(at?: MouseEvent \| HTMLElement \| { x, y }) => void` | Opens the menu. A click event or element anchors it to that element, a point opens it there. Calling it again from the same element closes it |
| `close`  | `() => void`                                           | Closes the menu                                                                                                                               |

The options are `title`, `disabled`, `inherit`, `editable` and `longPressDelay`, the same as the props below. They accept refs and getters.

### Behavior

- **Opening** — Right click, the Menu key or `Shift+F10` (anchored to the focused element), or a long-press on touch devices, including iOS Safari which never fires `contextmenu`.
- **Browser menu** — `Shift` + right click and right-clicking a text field show the browser's menu, so paste and spellcheck keep working. The `editable` prop opts a scope's text fields in.
- **Keyboard** — Focus moves into the menu. `↑` / `↓`, `Home`, `End` and typeahead move between items. `→` opens a submenu and `←` closes it.
- **Closing** — Clicking an item, clicking outside or pressing `Esc`. Focus returns to where it was. Escape only closes the top-most layer, so a context menu inside a modal never closes the modal too.
- **Mobile** — On touch phones the menu opens in a [Drawer](/docs/components/drawer), and submenus open in place with a back button. `noMobileDrawer` turns this off.
- **Styling** — The element the menu was opened in gets the `data-vui-context-open` attribute while it is open.

### Props

| Name             | Default | Type                                                                                                         |
| ---------------- | ------- | ------------------------------------------------------------------------------------------------------------ |
| `items`          | —       | `ContextMenuItem[]` `Ref` `(context) => ContextMenuItem[]` <br> Items of this scope                          |
| `title`          | —       | `string` <br> Label shown above the items of this scope                                                      |
| `disabled`       | `false` | `boolean` <br> Adds no items. Parent items are still shown                                                   |
| `inherit`        | `true`  | `boolean` <br> Set to `false` to leave out the items of parent scopes                                        |
| `editable`       | `false` | `boolean` <br> Opens the menu on text fields too, instead of the browser's menu                              |
| `longPressDelay` | `500`   | `number` <br> How long a touch has to be held to open the menu, in milliseconds                              |
| `noMobileDrawer` | `false` | `boolean` <br> Always use the floating menu. Only applies to the outermost `<ContextMenu>`, which renders it |

### Slots

| Name      | Accepts | Props                                             | Description                                                                                             |
| --------- | ------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `default` | `any`   | -                                                 | The content area of this scope                                                                          |
| `menu`    | `any`   | `close: () => void` `context: ContextMenuContext` | Custom content shown below this scope's `items`. `DropdownItem` components close the menu automatically |

The `menu` slot is useful for fully custom markup:

```vue
<template>
  <ContextMenu>
    <Card>Right click me</Card>
    <template #menu>
      <DropdownItem @click="share">
        Share
      </DropdownItem>
    </template>
  </ContextMenu>
</template>
```

### Exposes

When queried via `useTemplateRef`, this component exposes

| Name     | Type                   | Description                                                           |
| -------- | ---------------------- | --------------------------------------------------------------------- |
| `open`   | `method`               | Opens the menu, see [`useContextMenu`](#usecontextmenu) for arguments |
| `close`  | `method`               | Closes the menu                                                       |
| `isOpen` | `ComputedRef<boolean>` | Whether the menu is open and includes this scope's items              |
