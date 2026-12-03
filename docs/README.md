# TMX Mercury documentation

Project documentation for TMX Mercury.

## React 19 migration

| Document | What it covers |
|---|---|
| [React 19 migration plan](./react-19-migration-plan.md) | The agreed, ordered execution plan: hard constraints, decisions, PR sequence, release checklist and rollback. **Start here.** |
| [React 19 upgrade guide](./react-19-upgrade.md) | Technical reference for every React 19 breaking change, whether it affects this project, and the commands, diffs, validation and rollback. |
| [React 19 component and performance audit](./react-19-component-audit.md) | Component-by-component correctness and performance findings, React 19 hook fit, and a prioritized implementation plan. |

### Start here

- **Planning the upgrade:** read the [migration plan](./react-19-migration-plan.md) first; it
  holds the constraints, decisions and ordered PR sequence. The
  [upgrade guide](./react-19-upgrade.md) lists the five changes that actually affect this
  repository:
  1. `JSX.Element` → `React.JSX.Element` (8 occurrences);
  2. Babel must use the automatic JSX runtime;
  3. `@testing-library/react` 14 must become 16;
  4. `Entry.spec.tsx` needs a Suspense-safe rewrite;
  5. Module Federation shares React as a singleton, so host and remote must upgrade together.
- **Improving the app:** read the [component audit](./react-19-component-audit.md).
  Top issues are render-phase side effects (`data.sort`, `Notify()`), the `useData`
  dependency/cancellation bug, one `ScrollReveal` instance per card, micro-lazy imports, and
  unbounded municipality rows.

### Suggested order of work

Superseded by the [PR sequence](./react-19-migration-plan.md#4-pr-sequence) in the migration plan.
In short: docs, release gating, Yarn, correctness fixes, integration shape and React prep all land
on React 18; the React 19 runtime stays parked until the external consumer confirms React 19.

### Current validation status

Validated in an isolated copy on 2026-12-02 with `react@19.3.1`, `react-dom@19.3.1`,
`@types/react@19.3.3` and `@testing-library/react@16.3.3`:

| Check | Result |
|---|---|
| `tsc --noEmit` | Pass after the `JSX.Element` changes |
| Jest | 9/9 suites pass after the `Entry.spec.tsx` rewrite |
| Production build | Pass |
| `npm ci` | Pass after regenerating the lockfile |
| Browser smoke test | Not run |
| Module Federation host integration | Not run |
| Docker / GitHub Pages | Not run |

No production code has been changed yet; these documents are analysis and planning only.
