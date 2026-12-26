# Motion

Motion has three honest jobs: confirm an action, show where something went, or explain something that changes. If it does none of these, it needs to be the page's one signature moment or go.

## Choose the lightest tool

1. CSS transitions for hover, press, open and close.
2. CSS scroll-driven animations and view transitions for reveals and page changes.
3. A few lines of JavaScript with IntersectionObserver.
4. A library, when several parts must be coordinated and interrupted: Motion (MIT) or GSAP (free, but under Webflow's own licence, so install it from npm and do not copy it into a repository).
5. WebGL, when the visitor needs to inspect a real object or the scene is the idea.

Animate `transform` and `opacity`. Most interface motion sits between 100 and 500ms; exits are shorter than entrances.

## Write it as an extra

The page must be complete with no motion and no scripts.

```css
.reveal { /* visible by default */ }

@media (prefers-reduced-motion: no-preference) {
  @supports ((animation-timeline: view()) and (animation-range: entry 0% entry 60%)) {
    .reveal {
      animation: rise linear both;
      animation-timeline: view();
      animation-range: entry 0% entry 60%;
    }
  }
}

@keyframes rise { from { opacity: 0; translate: 0 1.5rem; } }
```

Scroll-driven animations reached all major browsers only in October 2026, so older devices will show the still version. That is fine if it was designed.

## Scrollytelling

Use it when each step changes what the reader understands. Do not use it for pricing, docs or checkout.

- Keep one graphic in place with `position: sticky` while short text steps scroll past.
- Keep the browser's own scroll speed and direction.
- On phones, stack each step with its own still graphic, unless the sticky version has been tested on a real one.
- Every step has a text equivalent, in reading order.
- An ancestor with `overflow: hidden` breaks sticky. Use `svh` rather than `vh` for full-height scenes.

## Marquees

Only for things nobody needs to read or click, such as a texture of names that also exist in a normal list. A marquee needs a visible pause button, one copy for screen readers with the duplicate marked `inert`, and a still, wrapped layout under reduced motion. Pausing on hover does not meet WCAG 2.2.2.

## In the storyboard

For each moving thing write the trigger, what changes, duration, the still version and what it is for. "Subtle animations" is not a specification.
