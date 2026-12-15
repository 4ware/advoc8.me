# Next.js template

This is a Next.js template with shadcn/ui.

## Adding components

To add components to your app, run the following command:

```bash
npx shadcn@latest add button
```

This will place the ui components in the `components` directory.

## Using components

To use the components in your app, import them as follows:

```tsx
import { Button } from "@/components/ui/button";
```

## Landing page

The landing page lives in `features/landing/` and follows the design of
[advocate-firm-preview.lovable.app](https://advocate-firm-preview.lovable.app/).

- Copy and example data: `features/landing/lib/content.ts`
- Colors: CSS variables in `app/globals.css`. `--navy` stays navy in both color
  schemes, `--heading` switches to near-white in dark mode.
- Fonts: DM Sans for text, Manrope for headings (`app/layout.tsx`)
- Dialogs: `LandingDialogProvider` renders the demo and open source dialogs. Open
  them with `<DialogButton dialog="demo">` or `<DialogButton dialog="source">`.
- Favicon: `app/icon.svg`, with `app/favicon.ico` rendered from it as a fallback
