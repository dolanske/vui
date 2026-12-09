<script setup lang="ts">
import type { ContextMenuItem } from '../components/ContextMenu/contextMenu'
import type { ChatMessageData } from './context-menu/ChatMessage.vue'
import { IconArrowClockwise, IconArrowRight, IconCommand, IconGear, IconTrash, IconUser } from '@iconify-prerendered/vue-ph'
import { computed, ref } from 'vue'
import Button from '../components/Button/Button.vue'
import Card from '../components/Card/Card.vue'
import Checkbox from '../components/Checkbox/Checkbox.vue'
import ContextMenu from '../components/ContextMenu/ContextMenu.vue'
import DropdownItem from '../components/Dropdown/DropdownItem.vue'
import DropdownTitle from '../components/Dropdown/DropdownTitle.vue'
import Flex from '../components/Flex/Flex.vue'
import Grid from '../components/Grid/Grid.vue'
import Input from '../components/Input/Input.vue'
import Modal from '../components/Modal/Modal.vue'
import ChatMessage from './context-menu/ChatMessage.vue'

const disabled = ref(true)
const modalOpen = ref(false)
const lastAction = ref('Right click anything on this page')

// Page level items, shown at the bottom of every menu on this page
const appItems: ContextMenuItem[] = [
  { label: 'Settings', icon: IconGear, href: '#settings' },
  { label: 'Reload', icon: IconArrowClockwise, shortcut: 'Ctrl+R', onSelect: () => location.reload() },
]

//
// Chat window

const messages = ref<ChatMessageData[]>([
  { id: 1, author: 'Ada', text: 'Has anyone tried the new context menu?', pinned: false },
  { id: 2, author: 'Grace', text: 'Yes, right click a message and the chat items show up below it.', pinned: true },
  { id: 3, author: 'Linus', text: 'The ⋯ button opens the same menu.', pinned: false },
])

const compact = ref(false)
const sort = ref<'oldest' | 'newest'>('oldest')
const draft = ref('')

const sortedMessages = computed(() => sort.value === 'oldest' ? messages.value : messages.value.toReversed())

function chatItems(): ContextMenuItem[] {
  return [
    { type: 'checkbox', label: 'Compact mode', checked: compact.value, keepOpen: true, onSelect: (value) => { compact.value = value } },
    { type: 'separator' },
    { type: 'label', label: 'Sort messages' },
    { type: 'radio', label: 'Oldest first', checked: sort.value === 'oldest', onSelect: () => { sort.value = 'oldest' } },
    { type: 'radio', label: 'Newest first', checked: sort.value === 'newest', onSelect: () => { sort.value = 'newest' } },
  ]
}

const composerItems: ContextMenuItem[] = [
  { label: 'Clear draft', icon: IconTrash, onSelect: () => { draft.value = '' } },
]

function togglePin(message: ChatMessageData) {
  message.pinned = !message.pinned
}

function remove(message: ChatMessageData) {
  messages.value = messages.value.filter(item => item !== message)
  lastAction.value = `Deleted a message from ${message.author}`
}
</script>

<template>
  <ContextMenu :items="appItems" class="mb-xxl">
    <h3 class="mb-s">
      Context menu
    </h3>
    <p class="mb-l text-color-light">
      {{ lastAction }}
    </p>

    <Card separators class="mb-l">
      <template #header>
        <h4>Chat</h4>
        <p>Messages, the chat window and this page each add their own items</p>
      </template>

      <ContextMenu :items="chatItems" title="Chat">
        <div :class="{ 'chat-compact': compact }">
          <ChatMessage
            v-for="message in sortedMessages"
            :key="message.id"
            :message
            @action="lastAction = $event"
            @toggle-pin="togglePin(message)"
            @remove="remove(message)"
          />
        </div>

        <Flex column gap="s" class="mt-m">
          <Input placeholder="Text fields keep the browser menu" />
          <ContextMenu :items="composerItems" editable>
            <Input v-model="draft" placeholder="This one opts in with `editable`" />
          </ContextMenu>
        </Flex>
      </ContextMenu>
    </Card>

    <Grid :columns="2" gap="m">
      <ContextMenu>
        <Card class="h-100">
          <h4>Template slot</h4>
          <p class="text-color-light">
            Items written with DropdownItem in the <code>#menu</code> slot, above the page items.
          </p>
        </Card>
        <template #menu>
          <DropdownTitle>
            Actions
            <template #end>
              3
            </template>
          </DropdownTitle>
          <DropdownItem>
            <template #icon>
              <IconUser />
            </template>
            New user
            <template #hint>
              <IconCommand />
              + C
            </template>
          </DropdownItem>
          <DropdownItem>
            <template #icon>
              <IconArrowRight />
            </template>
            Update
          </DropdownItem>
          <DropdownItem danger>
            <template #icon>
              <IconTrash />
            </template>
            Delete
          </DropdownItem>
        </template>
      </ContextMenu>

      <Card>
        <h4>Isolated</h4>
        <p class="mb-m">
          <code>:inherit="false"</code> leaves out the page items.
        </p>
        <ContextMenu :inherit="false" :items="[{ label: 'Only this item', onSelect: () => { lastAction = 'Isolated item' } }]">
          <div class="inner-target">
            Right click me
          </div>
        </ContextMenu>
      </Card>

      <Card>
        <h4>Disabled</h4>
        <p class="mb-m">
          The area adds nothing, only the page items show.
        </p>
        <Checkbox v-model="disabled" label="Disable the area's items" class="mb-s" />
        <ContextMenu :disabled :items="[{ label: 'Area action', onSelect: () => {} }]">
          <div class="inner-target">
            Right click me
          </div>
        </ContextMenu>
      </Card>

      <Card>
        <h4>Inside a modal</h4>
        <p class="mb-m">
          Escape closes only the menu, then the modal.
        </p>
        <Button @click="modalOpen = true">
          Open modal
        </Button>
        <Modal v-model:open="modalOpen">
          <template #header>
            <h3>Modal</h3>
          </template>
          <ContextMenu :items="[{ label: 'Copy', onSelect: () => {} }, { label: 'Paste', onSelect: () => {} }]">
            <div class="inner-target">
              Right click inside the modal
            </div>
          </ContextMenu>
        </Modal>
      </Card>

      <Card>
        <h4>Long press</h4>
        <p class="mb-m">
          On touch devices, press and hold for 300ms. Phones show a drawer.
        </p>
        <ContextMenu
          :long-press-delay="300"
          :items="[
            { label: 'Share', onSelect: () => {} },
            { label: 'Move to', items: [{ label: 'Inbox', onSelect: () => {} }, { label: 'Archive', onSelect: () => {} }] },
            { label: 'Disabled item', disabled: true, onSelect: () => {} },
          ]"
        >
          <div class="inner-target">
            Press and hold
          </div>
        </ContextMenu>
      </Card>
    </Grid>
  </ContextMenu>
</template>

<style scoped>
.inner-target {
  padding: var(--space-l);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--border-radius-m);
  text-align: center;
}

.chat-compact :deep(.chat-message p) {
  display: inline;
  margin-left: var(--space-xs);
}
</style>
