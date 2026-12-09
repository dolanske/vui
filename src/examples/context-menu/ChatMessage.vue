<script setup lang="ts">
import { IconArrowBendUpLeft, IconArrowSquareOut, IconCopy, IconDotsThree, IconSmiley, IconTrash } from '@iconify-prerendered/vue-ph'
import { useTemplateRef } from 'vue'
import Button from '../../components/Button/Button.vue'
import { useContextMenu } from '../../components/ContextMenu/contextMenu'

export interface ChatMessageData {
  id: number
  author: string
  text: string
  pinned: boolean
}

const { message } = defineProps<{
  message: ChatMessageData
}>()

const emit = defineEmits<{
  action: [description: string]
  togglePin: []
  remove: []
}>()

const reactions = ['👍', '❤️', '😂', '🎉']

const el = useTemplateRef('el')

// Message items are listed first, followed by the items of the chat window
// and the page around it
const { isOpen, open } = useContextMenu(el, ctx => [
  { label: 'Reply', icon: IconArrowBendUpLeft, shortcut: 'R', onSelect: () => emit('action', `Reply to ${message.author}`) },
  {
    id: 'copy',
    label: ctx.selection ? 'Copy selection' : 'Copy text',
    icon: IconCopy,
    shortcut: 'Ctrl+C',
    onSelect: () => {
      navigator.clipboard?.writeText(ctx.selection || message.text)
      emit('action', 'Copied')
    },
  },
  { label: 'React', icon: IconSmiley, items: reactions.map(reaction => ({ label: reaction, onSelect: () => emit('action', `Reacted with ${reaction}`) })) },
  { type: 'checkbox', label: 'Pinned', checked: message.pinned, onSelect: () => emit('togglePin') },
  { label: 'Open in new tab', icon: IconArrowSquareOut, href: `#message-${message.id}`, target: '_blank' },
  { type: 'separator' },
  { label: 'Delete', icon: IconTrash, danger: true, onSelect: () => emit('remove') },
], { title: 'Message' })
</script>

<template>
  <div ref="el" class="chat-message" :class="{ active: isOpen }">
    <div class="chat-message-body">
      <strong>{{ message.author }}</strong>
      <span v-if="message.pinned" class="text-color-lighter"> · pinned</span>
      <p>{{ message.text }}</p>
    </div>
    <Button size="s" plain square aria-label="More actions" @click="open">
      <IconDotsThree />
    </Button>
  </div>
</template>

<style scoped>
.chat-message {
  display: flex;
  align-items: flex-start;
  gap: var(--space-s);
  padding: var(--space-xs) var(--space-s);
  border-radius: var(--border-radius-m);

  &:hover,
  &.active {
    background-color: var(--color-button-gray);
  }

  .chat-message-body {
    flex: 1;
  }

  &:hover .chat-message-more,
  &.active .chat-message-more,
  .chat-message-more:focus-visible {
    opacity: 1;
  }
}
</style>
