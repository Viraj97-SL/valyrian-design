# Transitions

Working page: [`assets/transitions.html`](../assets/transitions.html)

Three patterns: list to detail with a shared picture, filtering with reordering, and a dialog that enters and leaves.

## When to use

- **Shared element:** the same thing exists on both sides, such as a picture in a list and on its own page. The movement answers "where did it go?"
- **Filter and reorder:** a few dozen items at most, where seeing them move explains the result.
- **Dialog:** a short task that must be finished or abandoned before going on.

## When not to

- Unrelated pages. A plain page load, or a very short fade, is clearer.
- Tools used all day. An animation that is pleasant once is a delay the hundredth time.
- Long lists, where hundreds of named elements make the browser stutter. Update instantly.
- A dialog for anything that deserves an address, or that people want to compare with the page behind.

## How it works

**Everything goes through `transition(update)`.** The update is an ordinary function that changes the page. If view transitions are missing, motion is reduced, or the tab is hidden, it simply runs. The animation is never part of the logic.

**List to detail**
- Links are real links to `#id`, and without scripts every detail is on the page below the list.
- Only the clicked picture gets the name `kite-art`, just before the change. After the change the detail's picture has it. On the way back the order is reversed.
- Only the picture travels. In testing, a title that moved as well crossed the text and split attention.
- The address, the page title and the Back button follow the view. Scroll position is restored on return.

**Filter**
- Each visible item gets its own temporary name, so the browser can match old places with new ones.
- Items are moved in the document, not only with CSS `order`, so reading and Tab order match what is seen.

**Dialog**
- Native `<dialog>` with `showModal()`. Closed is the base style; `@starting-style` and `allow-discrete` add the entrance and exit.
- Exit (150ms) is shorter than entrance (240ms).

For separate pages rather than one, use `@view-transition { navigation: auto }` in both pages and give matching elements the same name.

## What to change

- Durations and curves at the top. Stay between 100 and 500ms.
- `data-art`, `data-id`, `data-open`, `data-back` are the hooks. Keep them or map them to your components.
- If the picture is cropped differently in the two views, remove the two `kite-art` rules that hide the old image, and test the crossfade.
- In a framework, the update must finish drawing before the callback returns: `flushSync` in React, `await nextTick()` in Vue.
- The filter does not write to the address. If people will share results, add the choice to the query string.

## Failure modes

| Symptom | Cause |
|---|---|
| Nothing animates, or the console reports a duplicate name | Two displayed elements share one `view-transition-name` |
| Clicks ignored for a moment | The overlay catches them. `::view-transition { pointer-events: none }` |
| Fast double click ends on the wrong view | State set inside the callback, which runs later. Set it before |
| Page stuck half changed | Logic waiting for `transitionend`, which never comes with motion off |
| Unhandled promise errors | A skipped transition rejects `ready`. Catch it |
| A back swipe animates twice | The browser already did it. Check `event.hasUAVisualTransition` |
| Dialog vanishes instead of leaving | `display` and `overlay` missing from the transition list |

## Accessibility

- Focus moves in the same step as the change, not after the animation. Opening goes to the detail's heading; going back goes to the link that was used.
- The first load never moves focus.
- The number of results and the order are announced in a `role="status"` line that is also visible. Focus stays on the control.
- An empty result says why and offers a way out, which returns focus to the filters.
- `<dialog>` gives the inert page behind, Escape and focus return. A click outside does not close it, because the form could hold typed text.
- [MDN](https://github.com/mdn/content/blob/main/files/en-us/web/api/view_transition_api/index.md) warns that old and new content existing together can confuse reading position, focus and announcements. Keep it short.
- Triggered movement should be possible to switch off ([WCAG 2.3.3](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/animation-from-interactions.html), Level AAA). Here the system setting does it.

Browser support, from [web-features 3.51.0](https://registry.npmjs.org/web-features/-/web-features-3.51.0.tgz): transitions within a page since October 2025, between pages since December 2026, `@starting-style` since August 2024. Older browsers change instantly.

## Acceptance criteria

- [ ] With view transitions removed, every action still works and focus lands in the same places.
- [ ] With reduced motion, every change is instant.
- [ ] Browser Back and Forward work, and the list returns to its scroll position.
- [ ] A link to one item opens that item directly.
- [ ] Clicking an item and Back quickly ends on the list.
- [ ] After closing the dialog by Escape, focus is on the button that opened it and nothing was submitted.
- [ ] A screen reader hears the new count after each filter change.
- [ ] With scripts off, all items and details can be read.
