<!-- eslint-disable ts/no-use-before-define -->
<script setup lang='ts'>
import { computed } from 'vue'
import { formatUnitValue } from '../../lib/helpers'
import './skeleton.scss'

interface Props {
  radius?: string | number
  width?: string | number
  height?: string | number
  circle?: boolean
}

const {
  // @ts-expect-error I can't get ESLint to STOP moving DEFAULT_RADIUS below
  // this props declaration wtf
  radius = DEFAULT_RADIUS,
  width,
  height,
  circle,
} = defineProps<Props>()

const DEFAULT_RADIUS = 'var(--border-radius-s)'

// Give priority to radius, if it is NOT set to default
const bR = computed(() => formatUnitValue(circle && radius === DEFAULT_RADIUS ? 9999 : radius))

// When using `circle` prop, we want to use the same
// value for both height and width, but we can't
// know which one will be defined
// A circle uses whichever dimension was provided for both
const circleSize = computed(() => width ?? height ?? '32px')
const w = computed(() => formatUnitValue(circle ? circleSize.value : (width ?? '100%')))
const h = computed(() => formatUnitValue(circle ? circleSize.value : (height ?? '32px')))
</script>

<template>
  <div
    class="vui-skeleton"
    aria-hidden="true"
    :style="{
      borderRadius: bR,
      width: w,
      minWidth: w,
      height: h,
      minHeight: h,
    }"
  />
</template>
