<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Feature folder structure (project convention)

When implementing a new feature, always use feature folders: create a subfolder named after the feature (under `features/<feature-name>/`), and organize its code into subfolders by kind:

```
features/<feature-name>/
  components/   # UI components for the feature
  hooks/        # feature-specific hooks
  api/          # Elysia plugin for the feature's routes
  lib/          # helpers/utils for the feature (optional)
  types/        # feature types (optional)
```

Do not mix one feature's code into generic `components/`, `hooks/`, or `lib/` folders — those are reserved for truly shared, cross-feature code.

# API routes: Elysia (project convention)

All API routes use [Elysia](https://elysiajs.com). Never create per-endpoint Next.js `route.ts` files.

- Each feature exports an Elysia plugin from `features/<feature-name>/api/index.ts`.
- Plugins are mounted on the central instance in `lib/server.ts` (prefix `/api`) with `.use()`.
- The only Next.js API file is the catch-all mount `app/api/[[...slugs]]/route.ts`, which delegates to the Elysia app (`app.fetch`).
- Keep `export type App = typeof app` so the frontend can use an Eden treaty client (`import type { App }`).
