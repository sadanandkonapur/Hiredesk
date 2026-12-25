# HireDesk — Design System

**Status:** Implemented in Phase 1 in `src/app/globals.css` as CSS variables mapped to Tailwind theme utilities. Contrast is verified and enforced by `tests/unit/design-tokens.test.ts`. Do not use raw hex values in components.

## 1. Principles

- Minimal and premium. Whitespace over decoration.
- Clear information hierarchy: one primary heading per page, one primary action per view.
- Calm density. Tables are readable. Cards are used for discrete items, not for every section.
- Restraint: no decorative gradients, no oversized text, no animation that delays use.
- Accessible by default: contrast, focus rings, keyboard order, labels.

Inspiration: Linear, Stripe, Notion, Vercel, enterprise SaaS. No copied branding or layouts.

## 2. Color tokens (proposed)

| Token | Purpose | Proposed value | Contrast notes |
| --- | --- | --- | --- |
| `--background` | Page background | `#F2E6D6` (Warm Sand) | Base |
| `--surface-muted` | Section backgrounds | `#E9DCC9` | Soft sand |
| `--surface-raised` | Cards | `#FFF9F1` with border | |
| `--border` | Subtle borders and dividers | `#D9CBB6` | Decorative only |
| `--border-control` | Outline of interactive controls (secondary buttons, inputs) | `#3D524E` | Required 3:1 (WCAG 1.4.11) |
| `--foreground` | Body text | `#0F3D3A` (Deep Forest) | ≥ 4.5:1 on background |
| `--foreground-muted` | Secondary text | `#3D524E` | ≥ 4.5:1 on background |
| `--brand-navy` | Headings, primary surfaces, sidebar | `#0F3D3A` (Deep Forest) | |
| `--accent` | Links and focus | `#0F3D3A` (Deep Forest) | ≥ 4.5:1 on background |
| `--accent-hover` | Hover state | `#0C332F` | |
| `--gold` | Primary buttons and highlights | `#F4B13B` (Golden Hour) | Text on gold uses Deep Forest |
| `--terracotta` | Accent cards | `#E0745E` (Terracotta Clay) | Text on clay uses `#1F1A17` |
| `--success` | Success states | `#047857` (emerald) | Verify on white and on success tint |
| `--warning` | Warning states | `#B45309` (amber) | Verify on white. Do not use as text on tint without checking. |
| `--danger` | Error and destructive | `#B91C1C` (red) | Verify on white |
| `--focus-ring` | Keyboard focus | `#1D4ED8` at 2px offset | Must be visible against all surfaces |

Tints for status badges use light backgrounds (for example, `success-50`) with the darker text color. Each pair is checked for contrast.

Dark mode is out of scope for v1. The token structure allows adding it later.

### Measured contrast

Ratios are computed with the WCAG 2.x relative-luminance formula and checked in `tests/unit/design-tokens.test.ts`. The palette was updated on 2026-12-21 to Deep Forest, Golden Hour, Terracotta Clay, and Warm Sand. Golden Hour is used as a button background with Deep Forest text, because light text on that gold fails contrast. Terracotta cards use `#1F1A17` text.

| Pair | Ratio | Required | Result |
| --- | --- | --- | --- |
| Body text on background | 9.76:1 | 4.5:1 | Pass |
| Muted text on background | 6.78:1 | 4.5:1 | Pass |
| Deep Forest on Golden Hour | 6.40:1 | 4.5:1 | Pass |
| `#1F1A17` on Terracotta Clay | 5.61:1 | 4.5:1 | Pass |
| Golden Hour on Deep Forest | 6.40:1 | 4.5:1 | Pass |
| Warm Sand on Deep Forest | 9.76:1 | 4.5:1 | Pass |

Note: warning and success tints (`*-subtle`) are not yet paired with text in a component. Each new pairing must be added to the test before use.

## 3. Verification and evidence colors

Verification labels need distinct, non-color cues as well as color:

| Status | Label text | Color | Icon |
| --- | --- | --- | --- |
| `unverified` | "Unverified" | Neutral | Circle |
| `self_reported` | "Self-reported" | Neutral | User |
| `link_checked` | "Link checked" | Accent | Link |
| `verified` | "Verified by {source}" | Success | Check badge |

Labels are always visible text, never color alone.

## 4. Typography

- Typeface: Libre Franklin for all text, self-hosted with `@fontsource-variable/libre-franklin` and imported in `src/app/layout.tsx`, so no request goes to a third party. Chosen by the user's request on 2026-12-25 for a more natural look. Fraunces with Source Sans 3, Hanken Grotesk and Inter were used before.
- Scale (desktop; mobile uses the same steps with the smaller heading sizes):

| Role | Size | Line height | Weight |
| --- | --- | --- | --- |
| Display (marketing hero only) | 68px (60px from `sm`, 36px on mobile) | 1.05 | 600 |
| Marketing section heading (home page only) | 36px (30px on mobile) | 1.25 | 600 |
| Page heading (H1) | 30px | 36px | 600 |
| Section heading (H2) | 20px | 28px | 600 |
| Card heading (H3) | 16px | 24px | 600 |
| Body | 16px | 26px | 400 |
| Small | 13px | 20px | 400 |
| Label | 13px | 16px | 500 |

- Body text is never below 14px on screen except for captions and badges.
- Line length for prose is limited to about 70 characters.

## 5. Spacing, radius, elevation

- Spacing: 4px base. Use the scale 4, 8, 12, 16, 24, 32, 48, 64.
- Radius: `sm` 6px for inputs and badges, `md` 8px for buttons, `lg` 12px for cards and dialogs.
- Shadows: one subtle elevation for popovers and dialogs, one for hover on interactive cards. No heavy shadows.
- Borders are preferred over shadows for static containers.

## 6. Layout

- Max content width: 1200px for public pages, 1280px for workspaces with sidebar.
- Breakpoints follow Tailwind defaults: `sm` 640, `md` 768, `lg` 1024, `xl` 1280.
- Public header: the desktop nav and auth buttons start at `lg` (1024 px). Below that, the menu toggle is used. Changed from `md` in Phase 2 because the header overflowed by 30 px at 768 px.
- App shell: left sidebar at `lg` and above, collapsible. Top bar with title, search where relevant, and user menu. Below `lg`, a sheet-style navigation opened from the top bar.
- Public pages: top header with the public navigation, footer with legal links and contact.

## 7. Components

Use shadcn/ui primitives in `components/ui/`. Add a primitive only when a screen needs it.

Shared layout components to build in Phase 1:
- `PageHeader`: title, description, optional primary action.
- `EmptyState`: icon, title, one sentence, one action.
- `SectionCard`: heading, optional description, content, optional footer actions.
- `StatCard`: label, value, optional description. Value is always from real data or shows "No data yet".
- `StatusBadge`: maps domain statuses to labels and tints.
- `VerificationLabel`: as section 3.
- `ConfirmDialog`: required for destructive actions. The confirm button is labeled with the action, not "OK".
- `Skeleton` variants for cards, tables, and forms.

## 8. Forms

- Labels are always visible. Placeholders are not labels.
- Errors appear under the field and are linked with `aria-describedby`. Error text states what to do.
- Submit buttons show a pending state and are disabled while submitting.
- Success is shown as a toast or inline message that names what was saved.
- Required fields are marked in text, not only with an asterisk.

## 9. Tables and lists

- Header row is sticky on long tables.
- Numeric columns are right-aligned with tabular figures.
- Sorting and filters are visible and keyboard accessible.
- Pagination shows the range and total.
- On mobile, tables become stacked lists with the same information, not horizontal scrolling for primary data.

## 10. Motion

- Framer Motion only where it clarifies a state change (for example, a panel opening).
- Respect `prefers-reduced-motion`.
- No motion longer than 250ms for routine interactions.
- Do not animate large shapes or use `backdrop-blur` on sticky elements. Both repaint on every scrolled frame.
- The decorative illustration in the home page hiring section (`src/components/marketing/hero-illustration.tsx`) loops slowly (6 to 8 second cycles) with CSS keyframes defined in `globals.css`. It is hidden from assistive technology, never blocks or delays use, and stops under `prefers-reduced-motion`. It is shown from the `lg` breakpoint only.

## 11. Empty, loading, error states

- Loading: skeletons matching the final layout, not spinners for full pages.
- Empty: explains what will appear here and offers the next action if one exists.
- Error: states what failed, what the user can do, and a retry action where it makes sense. Never show raw stack traces or database messages.

## 12. Accessibility checklist

- Text contrast meets WCAG 2.2 AA (4.5:1 for body, 3:1 for large text and UI components).
- All interactive elements are reachable by keyboard and show a visible focus state.
- Icons that convey meaning have text alternatives.
- Charts have text summaries and data table alternatives.
- Touch targets are at least 44px on mobile.
- Fields are 16px on phones (a global rule in `globals.css`), because iOS Safari zooms in on smaller ones.
- Page titles and headings are unique per route.

## 13. Copy guidelines

- Plain language. Short sentences. Active voice.
- Button labels state the action: "Save profile", "Submit application", "Invite member".
- Do not claim verification, outcomes, or numbers the product cannot show.
- Sample data is labeled "Sample".
