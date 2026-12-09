<script setup lang="ts">
import type { ContextMenuItem } from '@dolanske/vui'
import { Card, ContextMenu } from '@dolanske/vui'
import { h, ref } from 'vue'
import { Icon } from '#components'

const messages = [
  { id: 1, author: 'Ada', text: 'Right click this message.' },
  { id: 2, author: 'Grace', text: 'Then right click next to it, in the card.' },
]

const compact = ref(false)
const icon = (name: string) => h(Icon, { name })

function messageItems(message: typeof messages[number]): ContextMenuItem[] {
  return [
    { label: 'Reply', icon: icon('ph:arrow-bend-up-left'), shortcut: 'R', onSelect: () => {} },
    { label: 'React', icon: icon('ph:smiley'), items: ['👍', '❤️', '🎉'].map(emoji => ({ label: emoji, onSelect: () => {} })) },
    { label: 'Copy text', icon: icon('ph:copy'), onSelect: () => navigator.clipboard?.writeText(message.text) },
    { type: 'separator' },
    { label: 'Delete', icon: icon('ph:trash'), danger: true, onSelect: () => {} },
  ]
}

function cardItems(): ContextMenuItem[] {
  return [
    { type: 'checkbox', label: 'Compact mode', checked: compact.value, keepOpen: true, onSelect: (value) => { compact.value = value } },
    { label: 'Open docs', icon: icon('ph:arrow-square-out'), href: 'https://github.com/dolanske/vui', target: '_blank' },
  ]
}
</script>

<template>
  <DocsExample>
    <template #component>
      <ContextMenu :items="cardItems" title="Chat" style="max-width: 420px; margin-inline: auto">
        <Card separators>
          <template #header>
            <h4 class="m-0">
              Chat
            </h4>
          </template>
          <ContextMenu
            v-for="message in messages"
            :key="message.id"
            :items="messageItems(message)"
            title="Message"
          >
            <p :class="compact ? 'mb-xxs' : 'mb-s'">
              <strong>{{ message.author }}</strong>
              <br v-if="!compact">
              {{ message.text }}
            </p>
          </ContextMenu>
        </Card>
      </ContextMenu>
    </template>
    <template #code>
      <slot />
    </template>
  </DocsExample>
</template>
