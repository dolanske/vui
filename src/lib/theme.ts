import type { ComputedRef, Ref } from 'vue'
import { useColorMode, useMutationObserver, usePreferredContrast, usePreferredDark, useStorage } from '@vueuse/core'
import { computed, effectScope, ref, watchEffect } from 'vue'

export type VuiTheme = 'light' | 'dark' | 'auto'
export type VuiContrast = 'more' | 'normal' | 'auto'

type ColorMode = ReturnType<typeof useColorMode<VuiTheme>>

let colorMode: ColorMode | null = null

/**
 * Lazily initialises VueUse's color mode. Nothing runs at import time, so apps
 * which manage the theme themselves are never overridden. Until the theme API
 * is used, styling follows the system preference via CSS.
 */
function getColorMode(): ColorMode {
  if (!colorMode) {
    // Detached scope, the color mode is global and must outlive any component
    colorMode = effectScope(true).run(() => useColorMode<VuiTheme>({
      initialValue: 'auto',
    }))!
  }

  return colorMode
}

/**
 * Lazily creates a persisted value which is mirrored to an attribute on
 * `<html>`. `toAttribute` returning `null` removes the attribute.
 */
function lazyRootAttribute<T extends string>(
  storageKey: string,
  attribute: string,
  initialValue: T,
  toAttribute: (_value: T) => string | null,
): () => Ref<T> {
  let store: Ref<T> | null = null

  return () => {
    if (!store) {
      store = effectScope(true).run(() => {
        const value = useStorage<T>(storageKey, initialValue)

        watchEffect(() => {
          if (typeof document === 'undefined')
            return

          const attr = toAttribute(value.value)
          if (attr === null)
            document.documentElement.removeAttribute(attribute)
          else
            document.documentElement.setAttribute(attribute, attr)
        })

        return value
      })!
    }

    return store
  }
}

// `auto` removes the attribute so CSS falls back to `prefers-contrast`.
// `normal` must stay on the element, otherwise the fallback would apply.
const getContrast = lazyRootAttribute<VuiContrast>(
  'vui-contrast',
  'data-contrast',
  'auto',
  value => value === 'auto' ? null : value,
)

const getPalette = lazyRootAttribute<string>(
  'vui-palette',
  'data-palette',
  'default',
  value => value === 'default' ? null : value,
)

/**
 * The selected theme mode. Can be `auto`, use `resolvedTheme` or `isDark` to
 * know which theme is actually displayed.
 */
export const theme: ComputedRef<VuiTheme> = computed(() => getColorMode().store.value)

/**
 * The selected contrast. Can be `auto`, use `resolvedContrast` to know which
 * contrast is actually displayed.
 */
export const contrast: ComputedRef<VuiContrast> = computed(() => getContrast().value)

/**
 * The selected color palette, `default` when none is set.
 */
export const palette: ComputedRef<string> = computed(() => getPalette().value)

interface ThemeObserver {
  rootClass: Ref<string>
  rootContrast: Ref<string | null>
  prefersDark: Ref<boolean>
  prefersContrast: Ref<string>
}

let observer: ThemeObserver | null = null

/**
 * Read-only observer of the root element and the system preferences. It never
 * writes anything, so reading the resolved values does not take over theme
 * management from the host app.
 */
function getObserver(): ThemeObserver {
  if (!observer) {
    observer = effectScope(true).run(() => {
      const root = document.documentElement
      const rootClass = ref(root.className)
      const rootContrast = ref(root.getAttribute('data-contrast'))

      useMutationObserver(root, () => {
        rootClass.value = root.className
        rootContrast.value = root.getAttribute('data-contrast')
      }, { attributes: true, attributeFilter: ['class', 'data-contrast'] })

      return {
        rootClass,
        rootContrast,
        prefersDark: usePreferredDark(),
        prefersContrast: usePreferredContrast(),
      }
    })!
  }

  return observer
}

/**
 * The theme which is actually displayed. Uses the `light` / `dark` class on
 * the root element when present, otherwise the system preference.
 */
export const resolvedTheme: ComputedRef<'light' | 'dark'> = computed(() => {
  // Without a browser (SSR), the displayed theme is unknown
  if (typeof document === 'undefined')
    return 'light'

  const { rootClass, prefersDark } = getObserver()
  const classes = rootClass.value.split(/\s+/)

  if (classes.includes('dark'))
    return 'dark'
  if (classes.includes('light'))
    return 'light'
  return prefersDark.value ? 'dark' : 'light'
})

export const isDark: ComputedRef<boolean> = computed(() => resolvedTheme.value === 'dark')

/**
 * The contrast which is actually displayed. Uses the `data-contrast` attribute
 * on the root element when present, otherwise the system preference.
 */
export const resolvedContrast: ComputedRef<'more' | 'normal'> = computed(() => {
  if (typeof document === 'undefined')
    return 'normal'

  const { rootContrast, prefersContrast } = getObserver()

  if (rootContrast.value === 'more' || rootContrast.value === 'normal')
    return rootContrast.value
  return prefersContrast.value === 'more' ? 'more' : 'normal'
})

/**
 * Write only. Reading the current mode here would make it a dependency of any
 * effect calling this function, so the effect would re-run (and overwrite the
 * theme) whenever it changes elsewhere. Assigning an unchanged value is a no-op.
 */
export function setColorTheme(newTheme: VuiTheme): void {
  getColorMode().store.value = newTheme
}

/**
 * Sets the `data-contrast` attribute on `<html>`. `auto` removes it and
 * follows the system preference.
 */
export function setContrast(newContrast: VuiContrast): void {
  getContrast().value = newContrast
}

/**
 * Sets the `data-palette` attribute on `<html>`. `default` removes it.
 */
export function setPalette(newPalette: string): void {
  getPalette().value = newPalette
}
