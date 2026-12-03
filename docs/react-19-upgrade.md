# React 19 upgrade guide

**Status:** analysis and migration plan (not applied to the app yet). The runtime upgrade is **on hold**: an external host on React 18 loads this remote at runtime. See [`react-19-migration-plan.md`](./react-19-migration-plan.md) for the agreed, ordered execution plan.
**Target:** React `19.3.x` (validated with `react@19.3.1` / `react-dom@19.3.1`)
**Project:** TMX Mercury
**Date:** 2026-12-02

This document has two parts:

1. every breaking change that ships with React 19, with an explicit note about whether it affects this repository;
2. a phased, low-risk migration plan that can be merged as a sequence of small pull requests.

The upgrade was validated in an isolated copy of the repository. Results are recorded in
[Validation evidence](#8-validation-evidence).

---

## 1. Executive summary

React 19 is a **low-to-moderate risk** upgrade for this app.

The app is already in good shape for React 19:

- it already boots with `createRoot` from `react-dom/client`;
- it does not use `ReactDOM.render`, `hydrate`, `unmountComponentAtNode` or `findDOMNode`;
- it does not use `propTypes`, `defaultProps` on function components, legacy context, string refs,
  `createFactory`, module-pattern factories, `react-test-renderer` or `react-dom/test-utils`;
- it has no custom ref callbacks and no `useReducer`, so the TypeScript ref/`useReducer` changes do
  not apply;
- `react-router-dom@6.30.4`, `react-infinite-scroll-component@6.1.0` and `react-bootstrap@2.10.10`
  all declare React 19-compatible peer ranges.

The real work is concentrated in five places:

| # | Finding | Why it matters |
|---|---------|----------------|
| 1 | **`JSX.Element` is used in 8 places** | `@types/react@19` removes the global `JSX` namespace. `tsc` fails until these become `React.JSX.Element`. |
| 2 | **Babel is still using the classic JSX transform** | React 19 expects the automatic runtime. The current output is `React.createElement`, which triggers the React 19 "outdated JSX transform" warning. |
| 3 | **`@testing-library/react@14` only supports React 18** | Its peer range is `react ^18.0.0`. Upgrade to v16 and add the `@testing-library/dom` peer. |
| 4 | **One test breaks because of React 19 Suspense timing** | `Entry.spec.tsx` renders inside `waitFor`; with React 19 the callback re-runs and accumulates DOM. Rewrite it to render once and use `findByText`. |
| 5 | **Module Federation shares React as a singleton** | A React 19 remote cannot be safely consumed by a React 18 host. The host and remote must move in lockstep, or the remote must stay on 18 until the host is ready. |

A sixth, unrelated but important finding: **`package-lock.json` is currently out of sync with
`package.json`**, so `npm ci` fails (`Missing: @parcel/watcher-*`). This must be fixed before relying
on CI. The repository also has both `package-lock.json` and `yarn.lock`, and different CI workflows
use different package managers. Pick one source of truth (npm is recommended, because the deploy
workflow already uses `npm ci`).

---

## 2. Current dependency inventory

| Package | Current | React 19 target | Notes |
|---|---:|---:|---|
| `react` | `^18.2.0` (installed 18.3.1) | `^19.3.1` | Keep `react` and `react-dom` on the same version. |
| `react-dom` | `^18.2.0` (installed 18.3.1) | `^19.3.1` | `19.3.1` peers on `react@^19.3.1`. |
| `@types/react` | `^18.2.52` (installed 18.3.24) | `^19.3.3` | Removes the global `JSX` namespace. |
| `@types/react-dom` | `^18.0.6` (installed 18.3.7) | `^19.3.0` | Must match `@types/react@19`. |
| `@testing-library/react` | `^14.2.1` (installed 14.3.1) | `^16.3.3` | v14 peer range is React 18 only. |
| `@testing-library/dom` | not declared | `^10.4.2` | Required peer of RTL 16. |
| `@testing-library/jest-dom` | `^6.6.3` | keep on 6.x | Do **not** jump to 8.0.0: it peers on Vitest `>=5 <6` and `@testing-library/dom >=10 <11`; this project uses Jest. |
| `@testing-library/user-event` | `^14.3.0` | keep | No React peer. |
| `react-router-dom` | `^6.22.0` (installed 6.30.4) | keep | Peer `react >=16.8`, so 19 is supported. v7 is a separate, optional migration. |
| `react-bootstrap` | `^2.10.0` (installed 2.10.10) | keep / remove | Peer `react >=16.14`; currently **not imported anywhere** in `src/`. |
| `react-infinite-scroll-component` | `^6.1.0` | keep | Peer `react >=16`; validated with React 19. v7 exists but is not required. |
| `scrollreveal` | `^4.0.9` | keep / replace | No React peer. Runtime cost is discussed in the component audit. |
| `react-lazy-load-component` | `^1.0.9` | **remove** | Not imported anywhere; peer is `react ^16.8.6`. |
| `@types/react-router-dom` | `^5.3.3` | **remove** | Wrong major for `react-router-dom@6`; v6 ships its own types. |
| `react-scripts` | `^0.0.0` | leave for now | Installed as 0.0.0. It is referenced by `src/react-app-env.d.ts` and `eslintConfig`, but it is not used by the webpack scripts. Removing it is a separate cleanup. |
| `jest` / `jest-environment-jsdom` | `^29.7.0` | keep | Works with RTL 16 + React 19. |
| `typescript` | `^5.9.3` | keep | Supports React 19 types. |
| `eslint-plugin-react` | `^7.37.2` | `^7.37.5` optional | Also fix the existing `"version": "detected"` typo to `"detect"`. |

---

## 3. What changes in React 19

### 3.1 Errors in render are no longer re-thrown

React 19 no longer catches and re-throws errors during render.

- Uncaught errors are reported to `window.reportError`.
- Errors caught by an Error Boundary are reported to `console.error`.
- `createRoot`/`hydrateRoot` accept new options: `onUncaughtError`, `onCaughtError` and
  `onRecoverableError`.

**Impact here:** none directly. The app has no Error Boundary and no custom error reporting.
If production monitoring is added later, use the new root callbacks instead of relying on
re-thrown errors.

```tsx
const root = createRoot(container, {
  onUncaughtError: (error, errorInfo) => reportError(error, errorInfo),
  onCaughtError: (error, errorInfo) => reportCaughtError(error, errorInfo),
});
```

### 3.2 Removed React APIs

#### `propTypes` and `defaultProps` on function components

`propTypes` are silently ignored. `defaultProps` is removed for function components; use default
parameters. Class components still support `defaultProps`.

**Impact here:** none. The app is TypeScript and does not use either API.

#### Legacy Context (`contextTypes` / `getChildContext`)

**Impact here:** none. No class component uses legacy context.

#### String refs

**Impact here:** none. No `ref="name"` usage.

#### Module-pattern factories

A component returning `{ render() { ... } }` is no longer supported.

**Impact here:** none.

#### `React.createFactory`

**Impact here:** none.

#### `react-test-renderer/shallow`

Removed in favour of the separate `react-shallow-renderer` package.

**Impact here:** none. The project uses Testing Library.

### 3.3 Removed React DOM APIs

| Removed API | Replacement | Impact here |
|---|---|---|
| `ReactDOM.render` | `createRoot(...).render(...)` | None: `src/bootstrap.tsx` already uses `createRoot`. |
| `ReactDOM.hydrate` | `hydrateRoot(...)` | None: no SSR/hydration. |
| `unmountComponentAtNode` | `root.unmount()` | None. |
| `ReactDOM.findDOMNode` | DOM refs | None directly. `react-bootstrap` has a `safeFindDOMNode` fallback for class instances, and `react-transition-group` falls back to `findDOMNode` when no `nodeRef` is passed. Neither path is exercised because `react-bootstrap` is not imported. Re-check if it is added later. |
| `react-dom/test-utils` | `act` moved to `react`; other helpers removed | None. No `test-utils` imports. Import `act` from `react` if it is added later. |

### 3.4 New deprecations

- **`element.ref`** is deprecated in favour of `element.props.ref` because `ref` is now a regular
  prop for function components.
- **`react-test-renderer`** is deprecated and now uses concurrent rendering. Migrate to Testing
  Library.

**Impact here:** none. Neither is used.

### 3.5 TypeScript breaking changes

These are the changes that matter most for this codebase.

#### Global `JSX` namespace removed

`JSX.Element` must become `React.JSX.Element` (or import `JSX` from `react`).

**Impact here: confirmed.** `tsc` fails with 8 errors:

- `src/Components/Cards/Cards.tsx:21`
- `src/Components/City/City.tsx:4`
- `src/Components/Feedback/Feedback.tsx:3`
- `src/Components/Feedback/Feedback.tsx:11`
- `src/Components/Icons/BackIcon.tsx:3`
- `src/Components/Icons/SearchIcon.tsx:3`
- `src/Components/ListStates/ListState.tsx:12`
- `src/Components/Search/Search.tsx:12`

Fix with the codemod or mechanically:

```bash
npx types-react-codemod@latest scoped-jsx ./src
```

```diff
- const Cards: React.FC<ICards> = (...): JSX.Element => {
+ const Cards: React.FC<ICards> = (...): React.JSX.Element => {
```

`React.JSX` exists in `@types/react@18` too, so this change can be made **before** the runtime
upgrade. That keeps the React 19 PR smaller.

#### `useRef` now requires an argument

`useRef()` without an argument is a type error. Use `useRef(undefined)` or `useRef<T>(null)`.

**Impact here:** none. `App.tsx` already uses `useRef<HTMLElement>(null)`.

#### Ref callbacks cannot return a value

Returning anything other than a cleanup function from a ref callback is now rejected. Wrap implicit
returns in a block.

**Impact here:** none. No ref callbacks.

#### `ReactElement["props"]` defaults to `unknown`

Code that introspects element props without a type argument must handle `unknown`.

**Impact here:** none.

#### `useReducer` typings changed

Prefer `useReducer(reducer)` with contextual typing, or `useReducer<State, [Action]>(reducer)`.

**Impact here:** none.

#### Deprecated type aliases removed

Examples: `ReactChild`, `ReactFragment`, `ReactNodeArray`, `ReactText`, `VoidFunctionComponent`,
`SFC`, `SFCElement`, `StatelessComponent`, `ChildContextProvider`.

**Impact here:** none.

#### New JSX transform is required

React 19 needs the automatic JSX runtime for ref-as-prop and the new JSX internals. Without it,
React logs an "outdated JSX transform" warning.

**Impact here: confirmed.** Both Babel configurations currently use the classic runtime:

- `.babelrc`
- `config/webpack.common.ts`

Transform a sample with the current config and you get:

```js
React.createElement("div", { className: "x" }, "hi");
```

With `runtime: "automatic"` you get `react/jsx-runtime` instead. `tsconfig.json` already has
`"jsx": "react-jsx"`, so only Babel needs updating.

### 3.6 Other breaking changes from the official changelog

| Change | Impact here |
|---|---|
| `javascript:` URLs in `src`/`href` now error | None: no user-controlled URLs. |
| `errorInfo.digest` removed from `onRecoverableError` | None: not used. |
| `unstable_flushControlled` removed | None. |
| `unstable_createEventHandle` removed | None. |
| `unstable_renderSubtreeIntoContainer` removed | None. |
| `unstable_runWithPriority` removed | None. |
| Deprecated `react-is` methods removed | None: `react-is` is not used. |

### 3.7 Notable changes that are not formally breaking

These do not require code changes, but they can change timing or behaviour and should be covered by
smoke tests.

- **StrictMode:** `useMemo`/`useCallback` reuse results between the double renders; ref callbacks are
  double-invoked on initial mount. The app does not enable StrictMode today. Do not enable it until
  the shadow-root effect and `Notify()` are made idempotent (see the component audit).
- **Suspense:** when a component suspends, React commits the nearest fallback immediately and then
  pre-warms the rest of the tree. This is what exposed the `Entry.spec.tsx` issue.
- **UMD builds removed:** irrelevant; the app uses webpack.
- **Libraries using React internals:** the `SECRET_INTERNALS...` suffix changed. No direct usage;
  check dependencies if a runtime error appears.
- **Batching:** sync/default/continuous lanes are batched.
- **Infinite update loops** caused by render-phase updates are now detected.
- **Popstate transitions** are synchronous.
- **Empty `src`/`href`:** React warns and does not set an empty string for most elements.
- **Hydration:** better diffs; unexpected `<head>`/`<body>` tags from extensions are tolerated.
  Irrelevant for this client-only app, but useful if SSR is added later.
- **`ref` as a prop**, ref cleanup functions, `<Context value>` and `<Context.Provider>` compatibility,
  document metadata (`<title>`, `<meta>`, `<link>`), stylesheet precedence, async scripts, custom
  elements, `use`, Actions and preload APIs are new capabilities, not breaking changes. See the
  component audit for where they fit.

### 3.8 React 19.1, 19.2 and 19.3

- **19.1:** owner stacks, `captureOwnerStack`, Suspense/SSR improvements. No documented breaking
  changes relevant here.
- **19.2:** `<Activity>`, `useEffectEvent`, `cacheSignal`, performance tracks, partial
  pre-rendering, `useId` prefix changes from `:r:` / `«r»` to `_r_`, and SSR Suspense batching.
  The `useId` prefix only matters if tests snapshot generated IDs; none do today.
- **19.3:** View Transitions and Fragment refs become stable, plus `browser()`, Trusted Types and
  smaller changes. No breaking changes were listed for this app's usage.

Targeting the latest `19.3.x` is reasonable. The breaking-change work is the same as upgrading to
19.0.

---

## 4. Project-specific risks

### 4.1 Module Federation host/remote compatibility (highest deployment risk)

Both Module Federation configs share React as a singleton and derive `requiredVersion` from
`package.json`:

- `config/webpack.common.ts`
- `craco.config.cjs` (appears unused: there is no `craco` dependency or script; verify before
  deleting it)

After the upgrade, the remote advertises `react@^19.3.1`. If a host shell still runs React 18, the
singleton resolution and hooks will be unsafe (typically "invalid hook call" or an unsatisfied
version warning). Options:

1. upgrade host and remote together;
2. keep the remote on React 18 until the host can move;
3. only after confirming compatibility, widen `requiredVersion` to a range such as
   `^18.0.0 || ^19.0.0` and test the combined app. Do **not** remove `singleton`.

Also consider sharing `react-router-dom` as a singleton if the host also uses it, and consider
exposing the remote as a router-agnostic component. Today the remote includes its own
`BrowserRouter`, which can conflict with a host router.

### 4.2 Package manager and lockfiles

- `package-lock.json` is out of sync; `npm ci` currently fails.
- `yarn.lock` also exists.
- `.github/workflows/checkout-ci.yml` uses `yarn install`, `yarn lint`, `yarn test`.
- `.github/workflows/deploy.yml` uses `npm ci --include=dev`.
- `Dockerfile` runs `npm install` and then `yarn start`.

Pick one package manager. Recommended: **npm**, because the deploy workflow already uses it.
Regenerate `package-lock.json`, update the remaining workflow and Dockerfile, and remove the other
lockfile. At minimum, regenerate both lockfiles after the upgrade so the two pipelines agree.

### 4.3 React 19 type package with React 18 runtime

Do not ship `@types/react@19` to production by itself. It is safe temporarily for a compile-only
preparation PR, but the runtime and types should land together before release.

### 4.4 `react-scripts@0.0.0`

`src/react-app-env.d.ts` references `react-scripts` types, and `package.json` has an
`eslintConfig` extending `react-app`. The webpack scripts do not use `react-scripts`, but removing
it requires replacing that type reference and checking ESLint. Leave it out of the React 19 PR.

### 4.5 Docker production install

`Dockerfile` sets `NODE_ENV=production` before `npm install`. Build-time packages are currently in
`dependencies` for that reason. If dependencies are reorganised, use a multi-stage build or
`npm install --include=dev`, otherwise the production image will not have webpack/TypeScript.

---

## 5. Step-by-step migration plan

> **Superseded:** this rollout is kept as technical reference only. The agreed, ordered execution
> plan is [`react-19-migration-plan.md`](./react-19-migration-plan.md) §4.

The plan is deliberately split so that every PR is independently revertible and most of the work is
done while still on React 18.

### Phase 0 — Baseline and branch

```bash
git switch -c chore/react-19-upgrade
npm install                  # repairs the stale package-lock before anything else
npx tsc --noEmit
npm test -- --runInBand
npm run build
```

Acceptance criteria:

- `tsc` passes;
- 9/9 tests pass;
- production build succeeds;
- the `npm ci` failure caused by the stale lockfile is resolved.

Commit the lockfile repair separately so a later failure is easy to isolate.

### Phase 1 — React 18-compatible preparation (PR 1)

Everything in this phase works on React 18 and removes work from the risky PR.

1. **Enable the automatic JSX runtime.**

`.babelrc`:

```diff
 "presets": [
   "@babel/preset-env",
-  "@babel/preset-react",
+  ["@babel/preset-react", { "runtime": "automatic" }],
   "@babel/preset-typescript"
 ]
```

`config/webpack.common.ts`:

```diff
 presets: [
   "@babel/preset-env",
-  "@babel/preset-react",
+  ["@babel/preset-react", { runtime: "automatic" }],
   "@babel/preset-typescript",
 ],
```

2. **Replace the global `JSX` namespace.**

```bash
npx types-react-codemod@latest scoped-jsx ./src
```

Or apply the 8 manual replacements listed in §3.5.

3. **Fix `Entry.spec.tsx`.**

```diff
-test('Should render component <Entry />', async () => {
-    await waitFor(async () => {
-        render(<Entry />, { wrapper: Router });
-        expect(screen.getByText('Baixando os dados...')).toBeInTheDocument();
-    });
-});
+test('Should render component <Entry />', async () => {
+    render(<Entry />, { wrapper: Router });
+    expect(await screen.findByText('Baixando os dados...')).toBeInTheDocument();
+});
```

Why: `waitFor` retries its callback. With React 19's Suspense timing, the callback can run more
than once and `render` appends another tree each time. Render once, then wait for the text.

4. **Remove dead dependencies.**

```bash
npm uninstall @types/react-router-dom react-lazy-load-component
```

`react-lazy-load-component` is not imported anywhere. `@types/react-router-dom@5` is the wrong
major and is unnecessary for v6.

5. **Fix the ESLint React version typo (optional but recommended).**

```diff
 "settings": {
   "react": {
-    "version": "detected"
+    "version": "detect"
   }
 }
```

6. **Recommended correctness hardening** (also in the component audit):
   - move `Notify()` out of `Entry.render` into `componentDidMount`/`useEffect`;
   - make the shadow-root effect idempotent with `host.shadowRoot ?? host.attachShadow(...)`.

Acceptance criteria: `tsc`, tests and build all pass **on React 18**.

### Phase 2 — Upgrade the test stack on React 18 (PR 2)

`@testing-library/react@16` supports React 18 and 19, so this can be done before the runtime jump.

```bash
npm install -D @testing-library/react@^16.3.3 @testing-library/dom@^10.4.2
```

Notes:

- RTL 16 uses `React.act` from `react`, not `react-dom/test-utils`.
- Keep `@testing-library/jest-dom` on 6.x. Version 8 peers on Vitest.
- `@testing-library/dom` must be declared explicitly.

Acceptance criteria: all tests pass on React 18 with RTL 16.

### Phase 3 — React 19 runtime and types (PR 3)

```bash
npm install react@^19.3.1 react-dom@^19.3.1
npm install -D @types/react@^19.3.3 @types/react-dom@^19.3.0
npm install
npx tsc --noEmit
npm test -- --runInBand
npm run build
```

If `npm install` resolves a different `19.x`, pin `react` and `react-dom` to the same version in
the lockfile. Do not mix `react@19.3.x` with `react-dom@19.2.x`.

Expected remaining fixes: none beyond Phase 1 if the preparation was complete.

Acceptance criteria:

- `npm ci` succeeds from the regenerated lockfile;
- `tsc` passes with `@types/react@19`;
- 9/9 tests pass;
- production build succeeds;
- no "outdated JSX transform" warning in the browser console.

### Phase 4 — Integration and rollout (PR 4 / release)

1. **Module Federation:** upgrade the host to React 19 in the same release, or keep the remote on
   React 18. Test the host + remote combination, not just the remote standalone.
2. **Docker:** rebuild the image and run the container.
3. **GitHub Pages:** verify the deployed base path and deep links.
4. **Smoke test:** list → state → back, search, infinite scroll, notification permission,
   shadow-root styles, refresh on `/estado/sp`.
5. **Observability:** optionally add `onUncaughtError`/`onCaughtError` to `createRoot`.

### Phase 5 — Optional adoption

After the runtime is stable, adopt the features that fit the app. See
`docs/react-19-component-audit.md` for the component-level plan:

- `useDeferredValue` for municipality search;
- route-level `lazy` instead of micro-lazy components;
- `preconnect` for the IBGE API and font hosts;
- `use` + Suspense for cached reads (optional experiment);
- `<title>`/`<meta>` for route metadata (test inside the shadow-root portal);
- `<Activity>` to preserve list state (19.2);
- `<ViewTransition>` for route transitions (19.3, optional);
- React Compiler after render-phase side effects are removed.

---

## 6. Suggested `package.json` diff

```diff
   "dependencies": {
+    "@testing-library/dom": "^10.4.2",
-    "@testing-library/react": "^14.2.1",
+    "@testing-library/react": "^16.3.3",
     "@testing-library/jest-dom": "^6.6.3",
     "@testing-library/user-event": "^14.3.0",
-    "@types/react-router-dom": "^5.3.3",
-    "react": "^18.2.0",
+    "react": "^19.3.1",
     "react-bootstrap": "^2.10.0",
-    "react-dom": "^18.2.0",
+    "react-dom": "^19.3.1",
     "react-infinite-scroll-component": "^6.1.0",
-    "react-lazy-load-component": "^1.0.9",
     "react-router-dom": "^6.22.0",
@@
   "devDependencies": {
-    "@types/react": "^18.2.52",
-    "@types/react-dom": "^18.0.6",
+    "@types/react": "^19.3.3",
+    "@types/react-dom": "^19.3.0",
```

`@testing-library/*` and `@types/*` are shown in their current sections. Moving all test-only
packages to `devDependencies` is a separate cleanup; see the Docker note in §4.5.

---

## 7. Codemods

Run these on a clean branch and review the diff:

```bash
# React runtime migrations (render, string refs, act, useFormState, propTypes)
npx codemod@latest react/19/migration-recipe

# TypeScript migrations (scoped JSX, useRef, ReactElement props, etc.)
npx types-react-codemod@latest preset-19 ./src
```

For this repository, the React runtime recipe is expected to be a no-op. The TypeScript recipe is
expected to change the 8 `JSX.Element` references. If a codemod touches more than expected, stop and
inspect it; do not commit codemod output blindly.

---

## 8. Validation evidence

Validated in an isolated copy on 2026-12-02.

| Check | Before (React 18.3.1) | After (React 19.3.1 + RTL 16.3.3) |
|---|---|---|
| `npx tsc --noEmit` | Pass | Pass after 8 `JSX.Element` → `React.JSX.Element` changes |
| `npx jest --silent` | 9/9 pass | 9/9 pass after the `Entry.spec.tsx` rewrite |
| `npm run build` | Pass | Pass |
| `npm ci` | Fail: lockfile missing `@parcel/watcher-*` | Pass after `npm install` regenerated the lock |
| Babel JSX output | `React.createElement` (classic) | `react/jsx-runtime` after `runtime: "automatic"` |
| Browser/dev-server smoke test | Not run | Not run |
| Module Federation host integration | Not run | Not run |
| Docker image / GitHub Pages | Not run | Not run |

The isolated validation also removed `@types/react-router-dom` and
`react-lazy-load-component`, and installed `@testing-library/dom@10.4.1`; no additional type errors
appeared.

---

## 9. Rollback plan

- **Phase 1 and Phase 2** are backward compatible with React 18. Revert only Phase 3 if React 19
  causes a runtime problem.
- **Phase 3** is a lockfile + package.json + type-annotation change. Revert the commit and run
  `npm ci` to restore React 18.
- **Module Federation:** if the host is not ready, deploy the previous remote build (React 18) rather
  than mixing versions.
- There are no data migrations or storage-format changes in this upgrade.

---

## 10. References

- React 19 upgrade guide: https://react.dev/blog/2024/04/25/react-19-upgrade-guide
- React 19 release: https://react.dev/blog/2024/12/05/react-19
- React 19.2 release: https://react.dev/blog/2025/10/01/react-19-2
- `createRoot` options: https://react.dev/reference/react-dom/client/createRoot
- New JSX transform: https://legacy.reactjs.org/blog/2020/09/22/introducing-the-new-jsx-transform.html
- `types-react-codemod`: https://github.com/eps1lon/types-react-codemod
- `react-codemod`: https://github.com/reactjs/react-codemod
