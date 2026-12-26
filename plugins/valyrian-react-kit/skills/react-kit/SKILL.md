---
name: react-kit
description: A searchable kit of 298 credited MIT components for React, Tailwind CSS and plain HTML, taken from shadcn/ui, Magic UI, Motion Primitives, Cult UI, Kibo UI and HyperUI. Covers buttons, forms, dialogs, navigation, sidebars, dashboards, sign-in pages, charts, tables, kanban, gantt, file upload, pricing, FAQ, calls to action, text effects, scroll effects and backgrounds. Use this skill when building an interface in React, Next.js or Tailwind and a ready component would save work, or when the user asks for a shadcn style component or block. Not for choosing the visual direction of a site.
license: MIT
compatibility: Components target React 19, Next.js and Tailwind CSS v4. HyperUI items need only Tailwind. The search script needs Node 20 or later.
metadata:
  version: "0.1.0"
---

# React kit

The kit gives you working structure and behaviour. It does not give you a design. The look comes from the project.

## Rules that matter most

1. **Restyle everything from the project's `DESIGN.md`.** Read it before you copy anything. Replace the colours, type, spacing, radius, borders, shadows and motion with the project's tokens. If there is no `DESIGN.md`, settle the direction first. The `design-direction` skill does this if it is installed. A page left in the default grey shadcn style or HyperUI indigo is not finished.
2. **Leave items with a `caution` alone unless the idea needs them.** Auroras, beams, glows, gradient text, globes and typewriters are the most common signs of an AI-made page. Before using one, say in one sentence what it does for this page. If you cannot, choose something else.
3. **Use one effect per page section at most**, and none on most sections.
4. **Replace all sample content.** Names, prices, quotes and figures in these files are invented. Never ship them as real.
5. **Keep the credit.** The header comment meets the MIT licence. Leave it in the copied file and copy the matching file from `licenses/` into the project's third-party notices.

## Find a component

`index.json` is over 100 KB, so do not read it whole. Paths below start at the plugin root, two folders above this file.

```bash
node scripts/find.mjs pricing               # search by word
node scripts/find.mjs --category forms      # list a category
node scripts/find.mjs --safe background     # leave out items with a caution
node scripts/find.mjs --show kibo/kanban    # files and packages it needs, including nested ones
```

Without Node, search the file for `"category":"forms"` or a word. Each component sits on one line.

Each entry has `id`, `name`, `source`, `category`, `use`, `npm`, `internal`, `file` and `tags`. Some also have `files` (a block with several files), `css` and `caution`.

## What is available

| Group | Category | Items | With caution | Examples |
| --- | --- | --- | --- | --- |
| Marketing sections | hero | 2 | 0 | `hyperui/hero-install-command`, `hyperui/hero-left` |
| Marketing sections | cta | 3 | 0 | `hyperui/cta-banner`, `hyperui/cta-install-command`, `hyperui/cta-dark-band` |
| Marketing sections | features | 3 | 0 | `hyperui/features-grid`, `hyperui/features-numbered-steps`, `hyperui/features-simple-grid` |
| Marketing sections | pricing | 3 | 0 | `hyperui/pricing-comparison-table`, `hyperui/pricing-monthly-yearly`, `hyperui/pricing-tiers` |
| Marketing sections | faq | 1 | 0 | `hyperui/faq-divided-chevrons` |
| Marketing sections | social-proof | 3 | 0 | `hyperui/logo-cloud-wordmarks`, `hyperui/stats-band`, `hyperui/testimonials-star-rating` |
| Marketing sections | footer | 1 | 0 | `hyperui/footer-slim` |
| Marketing sections | marketing | 3 | 0 | `hyperui/announcement-dismiss`, `hyperui/announcement-floating-card`, `kibo/announcement` |
| Marketing sections | page-template | 1 | 0 | `hyperui/page-developer-tool` |
| App screens | app-shell | 9 | 0 | `shadcn/sidebar-07`, `shadcn/sidebar-15`, `shadcn/sidebar-16`, `hyperui/app-shell-sidebar-grouped-links` |
| App screens | dashboard | 1 | 0 | `shadcn/dashboard-01` |
| App screens | auth | 6 | 0 | `hyperui/auth-reset-password`, `hyperui/auth-set-new-password`, `hyperui/auth-sign-in`, `hyperui/auth-sign-up-split` |
| App screens | onboarding | 3 | 1 | `cult-ui/intro-disclosure`, `cult-ui/onboarding`, `hyperui/empty-get-started` |
| App screens | planning | 4 | 0 | `kibo/calendar`, `kibo/gantt`, `kibo/kanban`, `kibo/list` |
| Controls | actions | 10 | 2 | `shadcn/button`, `shadcn/toggle-group`, `cult-ui/texture-button`, `kibo/theme-switcher` |
| Controls | forms | 31 | 1 | `shadcn/field`, `shadcn/combobox`, `kibo/dropzone`, `kibo/tags` |
| Controls | navigation | 20 | 5 | `shadcn/navigation-menu`, `shadcn/sidebar`, `shadcn/tabs`, `kibo/tree`, `hyperui/page-header-tabs` |
| Controls | disclosure | 7 | 2 | `shadcn/accordion`, `hyperui/accordion-single-open`, `motion-primitives/disclosure` |
| Controls | overlay | 20 | 7 | `shadcn/dialog`, `shadcn/sheet`, `shadcn/dropdown-menu`, `kibo/dialog-stack`, `motion-primitives/morphing-dialog` |
| Controls | survey | 1 | 0 | `cult-ui/choice-poll` |
| Content | card | 10 | 4 | `cult-ui/cutout-card`, `cult-ui/minimal-card`, `cult-ui/expandable`, `hyperui/card-event` |
| Content | layout | 6 | 1 | `shadcn/card`, `shadcn/resizable`, `shadcn/scroll-area` |
| Content | data-display | 18 | 1 | `shadcn/table`, `kibo/table`, `hyperui/stat-card`, `hyperui/table-sticky-headings`, `hyperui/timeline-vertical` |
| Content | charts | 21 | 0 | `shadcn/chart-area-interactive`, `shadcn/chart-bar-multiple`, `kibo/contribution-graph`, `hyperui/chart-donut` |
| Content | number | 3 | 2 | `cult-ui/timer`, `magicui/number-ticker`, `motion-primitives/sliding-number` |
| Content | feedback | 15 | 0 | `shadcn/empty`, `shadcn/sonner`, `shadcn/skeleton`, `kibo/banner`, `hyperui/toast-error-retry` |
| Content | media | 13 | 5 | `shadcn/carousel`, `kibo/video-player`, `kibo/image-crop`, `motion-primitives/image-comparison` |
| Content | chat | 5 | 0 | `shadcn/attachment`, `shadcn/bubble`, `shadcn/marker`, `shadcn/message` |
| Content | developer | 6 | 1 | `hyperui/code-block-highlighted`, `hyperui/code-block-tabs`, `kibo/snippet`, `magicui/code-comparison` |
| Content | collaboration | 1 | 0 | `kibo/cursor` |
| Content | typography | 1 | 0 | `shadcn/kbd` |
| Effects | motion | 6 | 6 | `motion-primitives/animated-group`, `motion-primitives/transition-panel`, `magicui/animated-list`, `magicui/marquee` |
| Effects | scroll | 6 | 5 | `magicui/text-reveal`, `motion-primitives/in-view`, `motion-primitives/scroll-progress` |
| Effects | text-effect | 18 | 17 | `motion-primitives/text-effect`, `motion-primitives/text-morph`, `magicui/highlighter`, `magicui/kinetic-text` |
| Effects | background | 17 | 11 | `magicui/grid-pattern`, `magicui/noise-texture`, `cult-ui/texture-overlay`, `magicui/dither` |
| Effects | border-effect | 4 | 4 | `magicui/shine-border`, `motion-primitives/border-trail`, `magicui/border-beam`, `motion-primitives/glow-effect` |
| Effects | cursor | 4 | 4 | `magicui/pointer`, `motion-primitives/cursor`, `motion-primitives/magnetic`, `motion-primitives/spotlight` |
| Effects | diagram | 2 | 2 | `magicui/animated-beam`, `magicui/orbiting-circles` |
| Effects | illustration | 3 | 0 | `cult-ui/squiggle-arrow`, `cult-ui/svg-bands`, `cult-ui/svg-shapes` |
| Effects | celebration | 1 | 1 | `magicui/confetti` |
| Helpers | utility | 6 | 0 | `kibo/qr-code`, `motion-primitives/useClickOutside`, `motion-primitives/usePreventScroll`, `shadcn/direction` |

## Choose well

- Start with shadcn/ui for controls, dialogs and forms. The others build on it.
- Use Kibo UI for heavy product features such as kanban, gantt, upload and tables.
- Use HyperUI for page sections, or when the project has no React.
- Use Motion Primitives when content needs to move with purpose. Use Magic UI and Cult UI sparingly, for one signature moment.
- Do not mix two versions of the same thing, such as two dialogs or two accordions.
- If the project already has a component for the job, use that one.

## Install in Next.js with Tailwind v4

1. Run `--show` on the component and note the files and packages.
2. Check `package.json` and `components/ui`. Do not overwrite components the project already has.
3. Install only the missing packages, with the project's package manager. Match the versions that `--show` prints. Newer major versions may break these files.
4. Copy each file to the place in the table and rewrite its imports.
5. Add the styles described below, then restyle.
6. Run the project's type check and build, and look at the result on a phone width and a desktop width.

| Import in the kit file | Kit file | Put it in |
| --- | --- | --- |
| `@/registry/new-york-v4/ui/x`, `@repo/shadcn-ui/components/ui/x` | `components/shadcn/x.tsx` | `@/components/ui/x` |
| `@/registry/new-york-v4/hooks/x` | `components/shadcn/hooks/x.ts` | `@/hooks/x` |
| `@/registry/new-york-v4/blocks/b/...` | `components/shadcn/blocks/b/` | your route folder and `@/components` |
| `@/hooks/x` | `components/motion-primitives/hooks/x.tsx` | `@/hooks/x` |
| `@/lib/utils`, `@repo/shadcn-ui/lib/utils` | `components/shadcn/lib/utils.ts` | `@/lib/utils` |

Give Magic UI, Motion Primitives, Cult UI and Kibo UI their own folders, such as `@/components/kibo/`. Some share a name with a shadcn/ui file, for example `table`, `calendar` and `combobox`.

### The cn helper

shadcn/ui files import `cn` from the `cn` package. The others import it from `@/lib/utils`. If the project already has `cn` in `@/lib/utils`, point every import there and skip the package. If it has neither, install `clsx` and `tailwind-merge` and add:

```ts
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

### Styles

- React files use the shadcn colour names: `background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `input`, `ring`, `chart-1` to `chart-5` and the `sidebar` set. Map each one to a `DESIGN.md` token in `globals.css`. This restyles most of the kit at once.
- Open and close animations need `tw-animate-css`. The chat items and some data states also use `shadcn/tailwind.css` from the `shadcn` package. Import both after `tailwindcss`.
- Some Magic UI items have a `css` field. Copy only the named section of `components/magicui/theme.css`. Without it the animation does nothing.

### Server and client

- Most files start with `"use client"`. Add it to any copied file that uses hooks, event handlers or Motion and lacks it.
- Load heavy items such as the globe, dither, gantt and charts with a dynamic import.

## Use a HyperUI item

Copy only the markup inside `<body>`. The `/component.css` and `/component.js` links belong to HyperUI's preview site and are not needed. Keep any inline `<script>` that opens a menu or runs a chart. In React, change `class` to `className`, `for` to `htmlFor`, and move the script into an effect.

- Items that list `@tailwindcss/forms` need `@plugin "@tailwindcss/forms";` in the CSS.
- Items that list `chart.js` load it from a CDN. Install the package instead.
- The kit holds the light versions. Add dark mode from your own tokens.

## Motion and access checks

Many files move without checking the reader's settings, and the `caution` field says so.

- Wrap the app in `<MotionConfig reducedMotion="user">` from `motion/react`. It covers transforms and layout moves only. Colour, opacity, canvas and CSS animation need their own check.
- For CSS animation, add `motion-reduce:animate-none`. For canvas, draw one still frame.
- Give anything that moves for more than five seconds a visible pause control. Pausing on hover alone does not work for touch or keyboard.
- Check that scrambled, split or looping text is still read once, as whole words, by a screen reader.
- Check contrast again after restyling, and tab through every control.

## Known problems

- The kit was not type-checked or rendered. Expect small fixes against current package versions.
- `shadcn/dashboard-01` uses TanStack Table 9 and `kibo/table` uses version 8. Do not put both in one app without updating one.
- Sidebar and dashboard blocks point to `/avatars/shadcn.jpg`, which is not included. Use your own image or the initials fallback.
- Sign-in blocks are screens only. They have no authentication.
- `kibo/glimpse` includes a server helper that fetches any address it is given. Allow only known hosts.
