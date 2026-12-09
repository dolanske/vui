# Theme

The theme API switches the color mode, [palette and contrast](/docs/tokens/theming) and reads which ones are displayed.

Nothing happens when the library is imported. Until the theme API is used, the page follows the system preferences through CSS, so apps which manage the class and attributes on `<html>` themselves are never overridden.

```ts
import { isDark, resolvedContrast, resolvedTheme, setColorTheme, setContrast, setPalette, theme } from '@dolanske/vui'

// Switch theme, persisted in localStorage
setColorTheme('dark') // 'light' | 'dark' | 'auto'

// The selected mode, can be 'auto'
theme.value

// The theme actually displayed, 'auto' resolved through the system preference
resolvedTheme.value // 'light' | 'dark'
isDark.value // boolean

// Palette and contrast, persisted in localStorage
setPalette('ocean') // sets data-palette on <html>, 'default' removes it
setContrast('more') // 'more' | 'normal' | 'auto'
resolvedContrast.value // 'more' | 'normal'
```

### Restoring the saved theme

Each saved choice is restored the first time its value is read or its setter is called. Do this once when your app starts:

```ts
// main.ts
import { contrast, palette, theme } from '@dolanske/vui'

// Applies the saved choices to <html>
void theme.value
void palette.value
void contrast.value
```

### API

| Name               | Type                              | Description                                                                                                                                |
| ------------------ | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `setColorTheme`    | `(theme: VuiTheme) => void`       | Sets the theme and applies the `light` / `dark` class to `<html>`. `auto` follows the system preference                                    |
| `theme`            | `ComputedRef<VuiTheme>`           | The selected mode. Reading it starts theme management                                                                                      |
| `resolvedTheme`    | `ComputedRef<'light' \| 'dark'>`  | The displayed theme. Read-only, it observes the class on `<html>` and the system preference and never changes anything. `light` during SSR |
| `isDark`           | `ComputedRef<boolean>`            | Shortcut for `resolvedTheme.value === 'dark'`                                                                                              |
| `setPalette`       | `(palette: string) => void`       | Sets `data-palette` on `<html>`. `default` removes it                                                                                      |
| `palette`          | `ComputedRef<string>`             | The selected palette, `default` when none is set                                                                                           |
| `setContrast`      | `(contrast: VuiContrast) => void` | Sets `data-contrast` on `<html>`. `auto` removes it and follows `prefers-contrast`                                                         |
| `contrast`         | `ComputedRef<VuiContrast>`        | The selected contrast, can be `auto`                                                                                                       |
| `resolvedContrast` | `ComputedRef<'more' \| 'normal'>` | The displayed contrast. Read-only, observes `data-contrast` on `<html>` and the system preference. `normal` during SSR                     |

```ts
type VuiTheme = 'light' | 'dark' | 'auto'
type VuiContrast = 'more' | 'normal' | 'auto'
```

See [Theming](/docs/tokens/theming) for defining palettes and high contrast colors.

### Server side rendering

`theme`, `palette`, `contrast`, the resolved values, the [viewport](/docs/library/viewport) object and the toast store are module level singletons. They are safe to import on the server, but their values only become meaningful in the browser. Avoid calling `pushToast` during server rendering, toasts would be shared between requests.
