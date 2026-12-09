# Theming

VUI themes are built from three independent settings, each stored on `<html>`:

| Setting    | Values                   | On `<html>`               | When not set                   |
| ---------- | ------------------------ | ------------------------- | ------------------------------ |
| Color mode | `light`, `dark`, `auto`  | `light` / `dark` class    | Follows `prefers-color-scheme` |
| Palette    | `default` or any name    | `data-palette="<name>"`   | Default VUI colors             |
| Contrast   | `normal`, `more`, `auto` | `data-contrast="<value>"` | Follows `prefers-contrast`     |

A palette covers both light and dark mode, and contrast can be combined with any palette. Everything below is plain CSS, no preprocessor needed.

### How color tokens work

Every [color](/docs/tokens/colors) has a `--light-*` and a `--dark-*` variant. VUI maps the active one to the `--color-*` variable which components use:

```css
:root.dark {
  --color-accent: var(--dark-color-accent);
}
```

So to change a color, override its `--light-*` and `--dark-*` variants, and both modes keep working. Always set them on `:root`, the mapping happens there, so overrides on other elements have no effect.

### 1. Change the default colors

```css
:root {
  --light-color-accent: rgb(247, 63, 31);
  --dark-color-accent: rgb(165, 47, 27);
}
```

VUI styles live in [cascade layers](/docs#styles-and-your-app), so any unlayered rule of your app wins without extra specificity.

### 2. Switch between light and dark

```ts
import { setColorTheme } from '@dolanske/vui'

setColorTheme('dark') // 'light' | 'dark' | 'auto'
```

Without a class on `<html>`, the page follows the system preference, including before JavaScript runs and during server rendering.

### 3. Add a palette

Scope your overrides to a `data-palette` attribute:

```css
:root[data-palette='ocean'] {
  --light-color-accent: rgb(14, 116, 144);
  --dark-color-accent: rgb(56, 189, 248);
  --dark-color-bg: rgb(8, 20, 28);
}
```

Then activate it:

```ts
import { setPalette } from '@dolanske/vui'

setPalette('ocean')
setPalette('default') // back to VUI colors
```

A palette can also change only one mode. A pure black dark theme overrides only `--dark-*` tokens:

```css
:root[data-palette='black'] {
  --dark-color-bg: rgb(0, 0, 0);
  --dark-color-bg-medium: rgb(8, 8, 8);
  --dark-color-bg-raised: rgb(18, 18, 18);
}
```

### 4. Add high contrast

Write the overrides once and apply them to two selectors, an explicit choice and the system preference when nothing was chosen:

```css
:root[data-contrast='more'] {
  --light-color-border: rgb(80, 80, 80);
  --dark-color-border: rgb(200, 200, 200);
  --light-color-text-lighter: var(--light-color-text);
  --dark-color-text-lighter: var(--dark-color-text);
}

@media (prefers-contrast: more) {
  :root:not([data-contrast]) {
    /* same declarations as above */
  }
}
```

```ts
import { setContrast } from '@dolanske/vui'

setContrast('more') // 'more' | 'normal' | 'auto'
```

`normal` keeps the attribute on `<html>`, so it also opts out of the system preference. `auto` removes it.

Contrast is meant to win over palettes, so place contrast rules **after** palette rules, both selectors have the same specificity. To tune a palette's high contrast version, combine both attributes:

```css
:root[data-palette='ocean'][data-contrast='more'] {
  --dark-color-accent: rgb(125, 211, 252);
}
```

Windows High Contrast (`forced-colors`) is handled by VUI separately and needs no setup.

### Without the theme API

The functions above only set the class and attributes on `<html>` and persist the choice in `localStorage`. You can set them yourself instead, for example from server rendered HTML:

```html
<html class="dark" data-palette="ocean" data-contrast="more"></html>
```

[`resolvedTheme`, `isDark` and `resolvedContrast`](/docs/library/theme) still reflect what is displayed.

### Overriding component styles

VUI styles live in cascade layers, so any rule of your app which is not in a layer wins. See [Installation](/docs#styles-and-your-app).
