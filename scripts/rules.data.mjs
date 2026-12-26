// Canonical rule set. `npm run build:rules` renders it into the design-direction and design-review skills.
// evidence: standard | research | guideline | convention
// access:   opened  = the source file itself was read
//           derived = follows by arithmetic or logic from an opened source (see note)
//           house   = this project's own default, no outside authority claimed
//           extract = only a search extract was read, so no figure is quoted from it
const WCAG = (path) => `https://github.com/w3c/wcag/blob/main/guidelines/sc/${path}.html`;
const VERCEL = 'https://github.com/vercel-labs/web-interface-guidelines';
const GOVUK = 'https://github.com/alphagov/govuk-design-system/blob/main/src';
const VITALS = 'https://github.com/GoogleChrome/web-vitals/tree/main/src';
const FD = 'https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md';
const HIG = 'https://developer.apple.com/design/human-interface-guidelines';
const CHECKED = '2026-12-26';
const r = (id, rule, evidence, access, source, breakWhen, check, note) => ({ id, rule, evidence, access, source, breakWhen, check, checked: CHECKED, ...(note ? { note } : {}) });

export const rules = [
  // Colour
  r('color.text-contrast', 'Text has at least 4.5:1 contrast; large text (24px, or about 18.5px bold) at least 3:1.', 'standard', 'opened', ['WCAG 2.2 SC 1.4.3 (AA)', WCAG('20/contrast-minimum')], 'Never for real text. Logos, disabled controls and decoration are exempt.', 'automated'),
  r('color.ui-contrast', 'Control boundaries, states and meaningful graphics have at least 3:1 against what is next to them.', 'standard', 'opened', ['WCAG 2.2 SC 1.4.11 (AA)', WCAG('21/non-text-contrast')], 'Never for parts needed to identify or understand something.', 'rendered'),
  r('color.not-alone', 'Colour is never the only carrier of meaning.', 'standard', 'opened', ['WCAG 2.2 SC 1.4.1 (A)', WCAG('20/use-of-color')], 'Never.', 'human'),
  r('color.proportion', 'Start from roughly 60% dominant, 30% secondary, 10% accent, then judge by eye.', 'convention', 'extract', ['LogRocket on 60-30-10 in UI', 'https://blog.logrocket.com/ux-design/60-30-10-rule/'], 'Full-bleed colour campaigns, photography-led pages, monochrome identities. Data colours in dashboards do not count.', 'human', 'No study testing this ratio was found.'),
  r('color.semantic-tokens', 'Components use role tokens (surface, text, accent, on-accent), not raw colour values.', 'guideline', 'opened', ['Apple HIG: Color', `${HIG}/color`], 'One-off artwork and illustrations.', 'automated'),
  // Typography
  r('type.measure', 'Body text runs to about 75 characters per line at most.', 'guideline', 'opened', ['GOV.UK Design System: Layout', `${GOVUK}/styles/layout/index.md`], 'Tables, code, and short captions.', 'rendered'),
  r('type.resize', 'Text can be enlarged to 200% without losing content or function.', 'standard', 'opened', ['WCAG 2.2 SC 1.4.4 (AA)', WCAG('20/resize-text')], 'Never.', 'rendered'),
  r('type.fluid-range', 'In clamp(), keep the maximum font size at or below 2.5 times the minimum.', 'standard', 'derived', ['WCAG 2.2 SC 1.4.4 (AA)', WCAG('20/resize-text')], 'When 200% zoom has been tested and passes.', 'automated', 'At 500% browser zoom, text is at least 5 x the minimum. That reaches 2 x the maximum only if max <= 2.5 x min.'),
  r('type.spacing-tolerance', 'Layouts survive a user setting line height 1.5, letter spacing 0.12em, word spacing 0.16em and paragraph spacing 2em.', 'standard', 'opened', ['WCAG 2.2 SC 1.4.12 (AA)', WCAG('21/text-spacing')], 'Never. Note: it requires tolerance, not authoring those values.', 'rendered'),
  r('type.job', 'Every typeface has a written job. If you cannot state it, remove the typeface.', 'convention', 'house', ['Project default', ''], 'Never costly to follow.', 'human'),
  r('type.not-thin', 'Avoid Ultralight, Thin and Light weights at small sizes.', 'guideline', 'opened', ['Apple HIG: Typography', `${HIG}/typography`], 'Large display text that still passes contrast.', 'human'),
  r('type.tabular', 'Numbers being compared use tabular figures.', 'guideline', 'opened', ['Vercel Web Interface Guidelines', VERCEL], 'Numbers inside running prose.', 'human'),
  // Layout
  r('layout.reflow', 'No sideways scrolling of the page at 320 CSS px wide.', 'standard', 'opened', ['WCAG 2.2 SC 1.4.10 (AA)', WCAG('21/reflow')], 'Maps, data tables and similar two-dimensional content, inside their own scroller.', 'automated'),
  r('layout.proximity', 'Space inside a group is smaller than space between groups, which is smaller than space between sections.', 'convention', 'house', ['Project default', ''], 'Deliberately continuous compositions.', 'human'),
  r('layout.structure-means-something', 'Numbers, eyebrows, dividers and borders encode real information.', 'guideline', 'opened', ['Anthropic frontend-design skill', FD], 'Numbering a real sequence is correct use, not an exception.', 'human'),
  r('layout.familiar-bones', 'Keep navigation, search, cart and primary action where people expect them; spend novelty on type, image, colour and one signature moment.', 'research', 'extract', ['Tuch et al. 2012, visual complexity and prototypicality', 'https://research.google.com/pubs/archive/38315.pdf'], 'Showcase portfolios where navigation is the demonstration, with a plain route to the content.', 'human'),
  r('layout.states', 'Design empty, sparse, dense, loading and error states, not only the ideal one.', 'guideline', 'opened', ['Vercel Web Interface Guidelines', VERCEL], 'Static pages without data.', 'human'),
  // Interaction and forms
  r('input.target-size', 'Pointer targets are at least 24 by 24 CSS px, or spaced to compensate. Aim for 44px on touch.', 'standard', 'opened', ['WCAG 2.2 SC 2.5.8 (AA)', WCAG('22/target-size-minimum')], 'Links inside sentences. The 44px aim comes from Vercel and Apple guidance, not WCAG AA.', 'rendered'),
  r('input.focus-visible', 'Keyboard focus is always visible.', 'standard', 'opened', ['WCAG 2.2 SC 2.4.7 (AA)', WCAG('20/focus-visible')], 'Never.', 'automated'),
  r('input.focus-not-hidden', 'Sticky headers and banners never fully cover the focused element.', 'standard', 'opened', ['WCAG 2.2 SC 2.4.11 (AA)', WCAG('22/focus-not-obscured-minimum')], 'Never.', 'human'),
  r('input.labels', 'Every input has a visible label. A placeholder is not a label.', 'guideline', 'opened', ['GOV.UK Design System: Text input', `${GOVUK}/components/text-input/index.md`], 'A search field with a visible search button may use an accessible name only.', 'automated'),
  r('input.zoom', 'Never disable browser zoom.', 'guideline', 'opened', ['Vercel Web Interface Guidelines', VERCEL], 'Never.', 'automated'),
  r('input.auth', 'Login never depends on a memory or puzzle test without an alternative; allow paste and password managers.', 'standard', 'opened', ['WCAG 2.2 SC 3.3.8 (AA)', WCAG('22/accessible-authentication-minimum')], 'Never.', 'human'),
  // Motion
  r('motion.pause', 'Anything that starts by itself, moves for more than five seconds and sits beside other content has a pause, stop or hide control. Hover-to-pause is not enough.', 'standard', 'opened', ['WCAG 2.2 SC 2.2.2 (A)', WCAG('20/pause-stop-hide')], 'Only when the movement is essential.', 'automated'),
  r('motion.reduced', 'Motion is written as opt-in under prefers-reduced-motion: no-preference, and the page is complete without it.', 'standard', 'opened', ['WCAG 2.2 SC 2.3.3 (AAA)', WCAG('21/animation-from-interactions')], 'Never. The criterion is AAA; this project treats it as a default.', 'automated'),
  r('motion.no-transition-all', 'List the properties you animate. Never use transition: all.', 'guideline', 'opened', ['Vercel Web Interface Guidelines', VERCEL], 'Never.', 'automated'),
  r('motion.interruptible', 'User input can interrupt any animation.', 'guideline', 'opened', ['Vercel Web Interface Guidelines', VERCEL], 'Never.', 'human'),
  r('motion.one-moment', 'One orchestrated moment beats the same fade-up on every section.', 'guideline', 'opened', ['Anthropic frontend-design skill', FD], 'Scrollytelling where each step reveals information.', 'human'),
  r('motion.no-scrolljack', 'Do not change scroll speed or direction.', 'research', 'extract', ['NN/g, Scrolljacking 101', 'https://www.nngroup.com/articles/scrolljacking-101/'], 'Short progressive reveals on showcase pages, tested on a phone.', 'human'),
  // Performance and media
  r('perf.vitals', 'LCP at most 2.5s, INP at most 200ms, CLS at most 0.1.', 'guideline', 'opened', ['GoogleChrome/web-vitals thresholds', VITALS], 'Record the reason and the measured value.', 'rendered', 'INP needs real users; lab tools use blocking time as a stand-in.'),
  r('media.dimensions', 'Images reserve their space with width and height or aspect-ratio.', 'convention', 'house', ['Project default, serves CLS', ''], 'Images positioned to fill a sized container.', 'automated'),
  r('media.alt', 'Every image has an alt attribute; decorative ones have an empty one.', 'standard', 'opened', ['WCAG 2.2 SC 1.1.1 (A)', WCAG('20/non-text-content')], 'Never.', 'automated'),
  // Content
  r('content.lang', 'The page states its language with a lang attribute on <html>.', 'standard', 'opened', ['WCAG 2.2 SC 3.1.1 (A)', WCAG('20/language-of-page')], 'Never.', 'automated'),
  r('content.real', 'Use real content. Never invent metrics, testimonials, clients or logos.', 'convention', 'house', ['Project default', ''], 'Clearly marked placeholders during gates 1 to 6.', 'human'),
];
