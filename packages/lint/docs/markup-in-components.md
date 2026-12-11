# house/markup-in-components

HTML (`h.*`) and styles (`stylex.create`, `keyframes`, `defineVars`, `createTheme`) live in `client/components` and `client/theme`; pages and apps compose components.

## Why

When pages build their own markup and styles, the same element is drawn several ways and a design change has to hunt through every page.

## Fix

Add or extend a component in `client/components` (styles in `client/theme`) and have the page compose it. `h.submodel` is allowed anywhere.
