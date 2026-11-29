## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Content

All portfolio content lives in JSON files in `src/content/`. Read [`CONTENT.md`](./CONTENT.md) before editing any of them: every fact is stored once and referenced by id. For Project V updates, follow [`PORTFOLIO_UPDATE.md`](./PORTFOLIO_UPDATE.md). Pages read content only through `getContent()` in `src/lib/content.ts`. Run `pnpm check` and `pnpm build` after any content change.

## Design system

The design system is the "Pranav Kushwaha" design system artifact (https://claude.ai/artifact/Xdb5WxEi6Vr2aUZfv7XLe7). Its brand book, tokens and component guidelines are the reference; the code mirrors it:

- `src/styles/tokens.css`: every colour, spacing, radius, layout and type token. Use `var(--token)`; never hard-code a colour or size.
- `src/styles/base.css`, `src/styles/link.css`: reset, focus and the global `.pk-link`. All three load through `src/layouts/BaseLayout.astro`, which every page uses.
- `src/components/ui/`: Section, Button, Card + CardGrid, Spotlight, Tag + StatusTag, Stat + StatGrid, ArrowIcon. Each holds its own scoped styles.
- Fonts (Inter, JetBrains Mono) are self-hosted by the Fonts API in `astro.config.mjs`.

Page rules: build pages from `<Section theme="night|day">`. The first section is `night` (it holds the WebGL hero), then alternate strictly. `band` (slate blue) is only for slim strips between sections, such as "Shipped at". Colours switch by the `data-theme` scope, so components never take a colour prop. If a token changes, update the artifact and `tokens.css` together.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
