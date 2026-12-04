# React 19 migration plan (agreed)

**Status:** agreed, not started. Execute on request.
**Last updated:** 2026-12-02
**Supersedes the rollout in:** [`react-19-upgrade.md`](./react-19-upgrade.md) §5–§6. That document remains the technical reference for every breaking change; this one is the ordered, reviewed plan.

## 1. Goal

React 19 for this app at **parity only** — same behaviour, same tests, no new features. The upgrade is a maintenance move, not a perf/feature project.

Feature adoption (`useDeferredValue`, `Activity`, `ViewTransition`, `use()`, route metadata) is out of scope; it gets judged separately later.

## 2. Hard constraints

| Constraint | Consequence |
|---|---|
| An **external consumer** loads `TmxMercury` via the runtime URL `remoteEntry.js`. | Every deploy changes code inside someone else's app. |
| That consumer is on **React 18** and **cannot be contacted**. | Treat React 18 as a hard constraint on the live remote. No React 19 on the existing entry. |
| Both GitHub Pages and Docker Hub deploy from this repo, with no staging. | Releases must be deliberate, not a side effect of merging. |
| The repo has **no staging environment**. | Pre-release verification happens on a local production build plus a host load check. |

Consequence: **the React 19 runtime upgrade is parked.** `react`/`react-dom` stay on `^18.2.0` until the consumer confirms React 19.

## 3. Decisions (and why)

| # | Decision | Rationale |
|---|---|---|
| 1 | Parity only; no Phase 5 features. | React 19 buys this app almost nothing today. |
| 2 | Land audit **PR A** before the runtime work, on React 18. | `sort`-during-render and effects are exactly what React 19 replays/double-invokes. Debug on the runtime you know. |
| 3 | Keep Module Federation and its current behaviour; do not touch the exposed component shape beyond an additive `basename` prop. | A live external consumer depends on it. |
| 4 | **Yarn only** (Classic 1.x). Delete `package-lock.json`. | `npm ci` is broken by a stale lock; the pipeline is split across yarn and npm. No Berry migration in this effort. |
| 5 | One branch + one PR per task; each merged only after approval. | Deploy side effects and review size stay controlled. |
| 6 | Deploy on **tags only**; `main` is safe to merge into. | The consumer should receive a new remote only when a release is cut. |
| 7 | Park React 19 as documentation only — no branch, no draft PR. | A draft PR against 18 will rot; the technical guide already holds the validated diff. |
| 8 | Commit `docs/` including this plan and `AGENTS.md` / `docs/agents/*`. | The plan must be reviewable and handable to an agent later. |

## 4. PR sequence

Each PR is its own branch, gets approval, then merges. **Do not start a later PR before its predecessor is approved.**

### PR 1 — Docs and decisions

- Commit `docs/` (this plan, `react-19-upgrade.md`, `react-19-component-audit.md`, `docs/agents/*`) and `AGENTS.md`.
- Add the status banner to `react-19-upgrade.md` pointing here.
- No application code.

**Done when:** `git status` is clean for those paths; no build/test impact.

### PR 2 — Release gating + host contract

- Change `deploy.yml` to run on `push: tags: ['v*']` (Docker + Pages).
- Split tag creation out of `build-and-deploy`: when the `release/next` PR merges, a job creates `vX.Y.Z`; the tag push triggers the deploy.
- Keep `standard-version` and the automatic `release/next` PR flow unchanged.
- Add a **Module Federation contract** section to `README.md`: entry URL, `name: TmxMercury`, exposed module, React singleton, `requiredVersion` derived from `package.json`, and "host must provide React 18 until v2."

**Done when:** merging to `main` does not deploy; pushing a `v*` tag does.

### PR 3 — Yarn only

- Regenerate `yarn.lock` from `package.json`.
- Delete `package-lock.json`.
- Add `"packageManager": "yarn@1.22.22"` and enable corepack where appropriate.
- `deploy.yml`: `npm ci --include=dev` → `yarn install --frozen-lockfile` (with `NODE_ENV=development` where needed).
- `checkout-ci.yml`: bare `yarn install` → `yarn install --frozen-lockfile`.
- `Dockerfile`: `npm install --ignore-scripts` → yarn equivalent; keep `CMD ["yarn", "start"]`.

**Done when:** `yarn install --frozen-lockfile`, `yarn build`, `yarn test` all pass from a clean `node_modules`.

### PR 4 — Audit A1: correctness

Still React 18.

1. `useData`: dependency `[param]`, `AbortController`, `loading`/`error`.
2. `ListState`: copy before `sort` + `useMemo`; remove derived `info` state.
3. `ListState` / `State`: replace `new RegExp(query, 'gi')` with normalized `includes` (no throw on `[` or `\`).
4. `Entry` / `NotifySystem`: call `Notify()` from an effect; store the result of `requestPermission()`.
5. Update the affected tests (`useData`, `Search`, `Cards`, `Entry`).

**Done when:** `tsc`, 9/9 tests, build; manual check of list → state → search → back.

### PR 5 — Audit A2: integration shape

Still React 18. Verified against the host.

1. `attachShadow` idempotent: `host.shadowRoot ?? host.attachShadow(...)`.
2. Move `Suspense` inside the portal; keep the host `<section>` outside it and use `useLayoutEffect`.
3. `basename`: optional prop, default derived from the deploy path (not `location.pathname`).
4. Confirm the exposed `./TmxMercury` still mounts in the host.

**Done when:** `tsc`, all tests and build pass; deep link `/tmx-mercury/estado/sp` survives a refresh in the standalone build; the host mounts the remote.

### PR 6 — React prep

Still React 18.

1. `runtime: "automatic"` in `.babelrc` and `config/webpack.common.ts`.
2. 8× `JSX.Element` → `React.JSX.Element` (`src/Components/{Cards/Cards,City/City,Feedback/Feedback,Icons/BackIcon,Icons/SearchIcon,ListStates/ListState,Search/Search}.tsx`).
3. `@testing-library/react@^16.3.3` + `@testing-library/dom@^10.4.2`; keep `jest-dom` on 6.x.
4. Remove `@types/react-router-dom`, `react-lazy-load-component`.
5. ESLint `"react": { "version": "detect" }`.

**Done when:** `tsc`, all tests, build; Babel output uses `react/jsx-runtime`; host still loads.

## 5. Parked: React 19 runtime

Blocked on the external consumer. When unblocked, cut a branch and apply `react-19-upgrade.md` Phase 3:

```
yarn add react@19.3.1 react-dom@19.3.1
yarn add -D @types/react@19.3.3 @types/react-dom@19.3.0
```

Already validated in an isolated copy: `tsc`, 9/9 tests, build, `npm ci`, JSX output. The only code change the isolated run needed is `React.JSX.Element` (done in PR 6) and the `Entry.spec.tsx` rewrite (React 19 Suspense timing — do it in the PR that bumps the runtime if the test still fails).

Before unblocking, require written confirmation of the consumer's React version. Do **not** widen `requiredVersion` "just in case"; a React 19 bundle under a React 18 singleton duplicates React or mismatches it.

## 6. Release checklist (every `v*` tag)

- [ ] `tsc --noEmit`
- [ ] `yarn test` — 9/9
- [ ] `yarn build`
- [ ] Local production smoke: list → state → back; search; infinite scroll; notification permission; refresh on `/estado/sp`.
- [ ] Host still loads the new `remoteEntry.js`.
- [ ] Docker image builds and runs.
- [ ] GitHub Pages base path and deep links work.

## 7. Rollback

- PRs 2–6 are independent and revertible; revert the offending PR.
- A bad release: revert the release commit, re-tag, redeploy — or restore the previous tag's remote so the consumer sees React 18 again.
- No data or storage-format migrations are part of this plan.

## 8. Out of scope

Audit PR B (performance) and PR C (React 19 features), audit PR D cleanup, StrictMode, removing Module Federation, Yarn Berry, `react-scripts`, `react-bootstrap`/`bootstrap`/`scrollreveal`, React Compiler.

## 9. How to start

Ask for a specific PR ("start PR 4"). The agent should read this plan plus `docs/react-19-upgrade.md` and `docs/react-19-component-audit.md` before touching code, open a branch named after the task, and stop for approval before merging.
