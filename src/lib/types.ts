/* eslint-disable unused-imports/no-unused-vars -- enum members are part of the public API */
import type { ComponentPublicInstance } from 'vue'

export enum Size {
  s = 's',
  m = 'm',
  l = 'l',
}

export type Sizes = 's' | 'm' | 'l'

export type DeepRequired<T> = { [K in keyof T]: DeepRequired<T[K]> } & Required<T>

export type VueClass = string | Record<string, | boolean> | Array<string | Record<string, string | boolean>>

// Floating UI imported types were ruining the build so here we go
export type PopoutMaybeElement<T> = T | ComponentPublicInstance | null | undefined

/**
 * A position on the page which is not an element, e.g. the cursor position a
 * context menu opens at. `contextElement` is the element whose scrolling and
 * resizing moves the position.
 */
export interface PopoutVirtualElement {
  getBoundingClientRect: () => DOMRect
  contextElement?: Element
}

export type Placement = 'top' | 'right' | 'bottom' | 'left' | 'top-start' | 'top-end' | 'right-start' | 'right-end' | 'bottom-start' | 'bottom-end' | 'left-start' | 'left-end'

export type Spaces = 'xxxs' | 'xxs' | 'xs' | 's' | 'm' | 'l' | 'xl' | 'xxl' | 'xxxl'

export enum SpaceSize {
  xxxs = 'xxxs',
  xxs = 'xxs',
  xs = 'xs',
  s = 's',
  m = 'm',
  l = 'l',
  xl = 'xl',
  xxl = 'xxl',
  xxxl = 'xxxl',
}

export type MaybeArray<T> = T | T[]
