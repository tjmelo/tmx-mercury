# React 19 component and performance audit

**Status:** analysis and recommendations (no production code changed)
**Scope:** every component and hook that participates in the running app
**Target runtime:** React `19.3.x` (see `docs/react-19-upgrade.md`)
**Date:** 2026-12-02

This audit answers two questions:

1. **Correctness:** which components will behave differently or become fragile under React 19's
   concurrent renderer, StrictMode and Suspense timing?
2. **Performance:** which components do avoidable work, and which React 19 hooks or rendering
   strategies remove that work?

The recommendations are ordered by impact. Anything labelled **P0** should be fixed before or with
the React 19 upgrade. **P1** is worth doing in the same release. **P2** is cleanup or optional polish.

---

## 1. Render flow

```text
src/index.tsx
  └─ dynamic import("./bootstrap")          ← Module Federation async boundary
      └─ bootstrap.tsx                      ← createRoot
          └─ App.tsx                        ← BrowserRouter + shadow DOM + portal
              └─ Entry.tsx                  ← class component, lazy Router
                  └─ Router.tsx             ← / and /estado/:estado
                      ├─ ListState.tsx      ← states list, search, ScrollReveal
                      │   ├─ Cards.tsx
                      │   ├─ Search.tsx
                      │   └─ Render.tsx
                      └─ State.tsx          ← municipalities, infinite scroll
                          ├─ City.tsx
                          └─ Search.tsx
```

The data layer is `hooks/useData.ts` → `service/RequestAPI.ts` (axios → IBGE API). `NotifySystem.ts`
is called from `Entry`.

---

## 2. Top findings

| # | Priority | Component | Finding | Recommended fix |
|---|---|---|---|---|
| 1 | **P0** | `ListState.tsx` | `data.sort(...)` mutates state during render. React 19 may render concurrently and replay renders. | Copy + memoize: `useMemo(() => [...data].sort(...), [data])`. |
| 2 | **P0** | `hooks/useData.ts` | `useEffect` has `[]` instead of `[param]`; navigating between states can keep the previous state's municipalities. No abort, no error state. | Add `[param]`, `AbortController`, `loading`/`error`, and optionally a cache. |
| 3 | **P0** | `Entry.tsx` / `NotifySystem.ts` | `Notify()` is a side effect in `render()`, and the permission callback stores the **old** `Notification.permission` value. | Call it from `useEffect`/`componentDidMount`; use `requestPermission().then(permission => ...)`. |
| 4 | **P0** | `ListState.tsx`, `State.tsx` | `new RegExp(query, 'gi')` throws when the user types an invalid pattern such as `[` or `\`. | Use `includes` on normalized strings, or escape the input. |
| 5 | **P0** | `App.tsx` | `basename={location.pathname}` changes with the current URL. A deep link such as `/tmx-mercury/estado/sp` gets the wrong basename. | Use a stable base path (prop, build constant or public path). |
| 6 | **P0** | `App.tsx` | The top-level `<Suspense>` wraps the `<section>` that hosts the shadow root. A suspension can replace the host; the shadow root is created in an effect with `[]`, so a remount leaves the portal target detached. The fallback is also outside the shadow root, so it loses the scoped styles. | Keep the host outside Suspense and move Suspense inside the portal; make shadow-root creation idempotent. |
| 7 | **P1** | `Cards.tsx` | `useEffect` creates one `ScrollReveal` instance **per card**, and each instance selects **all** cards. With 27 cards this is O(n²) DOM work. | Instantiate ScrollReveal once in the list, or replace it with CSS/IntersectionObserver. |
| 8 | **P1** | `ListState.tsx` | `info` is derived state updated by `useEffect`, and `renderData` is rebuilt every render. This adds a render pass and makes search results stale when data changes. | Derive filtered data with `useMemo`; delete `info` and the effect. |
| 9 | **P1** | `ListState.tsx`, `State.tsx` | Micro-lazy imports (`Search`, `Cards`, `Render`, `City`) create request waterfalls and fallback flicker for tiny components. | Split at the route level; import small above-the-fold components eagerly inside the route chunk. |
| 10 | **P1** | `State.tsx` | Up to 5,570 municipality rows can accumulate in the DOM; every parent render re-renders all visible rows. | Memoize `City`, memoize `renderData`, add `content-visibility`, and consider virtualization. |
| 11 | **P1** | `State.tsx` | Filtering runs synchronously on every keystroke on the full list. | `useDeferredValue` for the query; keep the input update urgent. |
| 12 | **P1** | `RequestAPI.ts` | The custom `X-Custom-Header` makes the cross-origin IBGE GET a non-simple request, forcing a CORS preflight `OPTIONS` round trip. | Remove the header, or replace axios with `fetch` and `Accept: application/json`. |
| 13 | **P1** | `Cards.tsx` | `link={() => e}` is a new function on every render (defeats `memo`) and does nothing useful. | Remove the `link` prop or pass a genuinely stable handler. |
| 14 | **P2** | `Entry.tsx` | The component is a class that only calls `Notify()` and renders `<Router />`. | Convert to a function component with `useEffect`. |
| 15 | **P2** | `Render.tsx` | It is a 5-line wrapper that is lazy-loaded. | Import eagerly or inline the `div`. |
| 16 | **P2** | `Feedback.tsx` | `role="alert"` is used for loading, which is noisy for screen readers. | Use `role="status"` + `aria-live="polite"` for loading; keep `alert` for warnings. |
| 17 | **P2** | `package.json` | `bootstrap`, `react-bootstrap`, `react-lazy-load-component` are unused; `axios` and `scrollreveal` can be replaced. | Remove dead packages after bundle analysis. |

---

## 3. Component-by-component audit

### 3.1 `src/bootstrap.tsx` and `src/index.tsx`

Current state:

- `createRoot` is already correct for React 18/19.
- No root error callbacks.
- The dynamic import has no failure handler.
- There is no StrictMode.

Recommendations:

1. Add a null check for `#root`.
2. Add React 19 root error callbacks if observability is desired:

```tsx
const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

const root = createRoot(container, {
  onUncaughtError: (error, errorInfo) => console.error('Uncaught render error', error, errorInfo),
  onCaughtError: (error, errorInfo) => console.error('Caught render error', error, errorInfo),
});
```

3. Handle a failed remote/chunk load:

```ts
import('./bootstrap').catch((error) => {
  console.error('Failed to load TMX Mercury', error);
  const root = document.getElementById('root');
  if (root) root.textContent = 'Não foi possível carregar a aplicação.';
});
```

4. **Do not enable StrictMode yet.** React 18/19 StrictMode double-invokes effects in development.
   The current `App` effect calls `attachShadow` unconditionally; the second invocation throws
   `Shadow root cannot be created on a host which already hosts a shadow tree`. Enable StrictMode
   only after the shadow-root effect is idempotent and `Notify()` is out of render.

### 3.2 `src/App.tsx` — shadow DOM and Suspense lifecycle

Current state:

```tsx
const sectionRef = useRef<HTMLElement>(null);
const [shadowRootRef, setShadowRootRef] = useState<ShadowRoot | null>(null)

useEffect(() => {
    if (sectionRef.current) {
        const shadowRoot = sectionRef.current.attachShadow({ mode: 'open' });
        ...
        setShadowRootRef(shadowRoot)
    }
}, []);
```

Issues:

- `attachShadow` is not idempotent. A remount or StrictMode double effect throws.
- The top-level `<Suspense>` wraps the `<section>` that owns the shadow root. When a descendant
  suspends, the boundary can replace the host. The effect has `[]`, so a re-created host does not
  get a new shadow root.
- The fallback is rendered outside the shadow root, so `.mercury-feedback` styles are not available
  unless the document also loads them.
- `basename={location.pathname}` is unstable for deep links.

Recommended shape:

```tsx
import React, { Suspense, useLayoutEffect, useRef, useState } from 'react';
import { createPortal, preconnect } from 'react-dom';
import { BrowserRouter } from 'react-router-dom';
import { Loading } from './Components/Feedback';
import Entry from './Components/Entry';
import { APP } from './contants';
import styles from './App.scss';

type AppProps = {
  basename?: string;
};

const App = ({ basename = '/' }: AppProps) => {
  const hostRef = useRef<HTMLElement>(null);
  const [shadowRoot, setShadowRoot] = useState<ShadowRoot | null>(null);

  preconnect('https://servicodados.ibge.gov.br');
  preconnect('https://fonts.googleapis.com');
  preconnect('https://fonts.gstatic.com');

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });

    if (!root.hasChildNodes()) {
      root.innerHTML = APP.LINK_STYLE ?? '';
      const style = document.createElement('style');
      style.textContent = styles;
      root.appendChild(style);
    }

    setShadowRoot(root);
  }, []);

  return (
    <BrowserRouter basename={basename}>
      <section id="tmx-mercury" ref={hostRef}>
        {shadowRoot &&
          createPortal(
            <Suspense fallback={<Loading />}>
              <Entry />
            </Suspense>,
            shadowRoot
          )}
      </section>
    </BrowserRouter>
  );
};

export default App;
```

Why:

- the host stays mounted while the portal content suspends;
- the fallback is inside the shadow root and gets the scoped styles;
- `host.shadowRoot ?? attachShadow(...)` makes the effect StrictMode-safe;
- `useLayoutEffect` attaches before paint, avoiding an empty flash;
- `basename` becomes an explicit integration contract instead of being guessed from
  `window.location.pathname`.

For standalone deployment, pass a stable value derived from the public path. For Module Federation,
the host should pass its mount path to the remote.

Optional React 19 improvements:

- Render `<title>`/`<meta>` inside the portal to let React 19 hoist route metadata. **Test this inside
  the shadow root**: metadata hoisting targets the document head, which is outside the shadow root.
  If it does not behave as expected, set `document.title` in an effect instead.
- Consider constructable stylesheets (`shadowRoot.adoptedStyleSheets`) instead of appending a
  `<style>` element. This is an optional micro-optimization.

### 3.3 `src/Components/Entry/Entry.tsx`

Current state:

```tsx
class Entry extends React.Component {
    render() {
        Notify();
        return (<section><Router /></section>);
    }
}
```

Issues:

- `Notify()` is a side effect in render. Concurrent rendering can run render more than once. A
  permission prompt or localStorage write should not be tied to render.
- The class has no state, refs or lifecycle; it exists only to call `Notify()`.

Recommended shape:

```tsx
import React, { Suspense, lazy, useEffect } from 'react';
import { Notify } from '../../service/NotifySystem';
import { Loading } from '../Feedback';

const Router = lazy(() => import('../Router'));

const Entry = () => {
  useEffect(() => {
    Notify();
  }, []);

  return (
    <section>
      <Suspense fallback={<Loading />}>
        <Router />
      </Suspense>
    </section>
  );
};

export default Entry;
```

If `Router` becomes route-split at the `Router` level, remove the `lazy` here and keep one Suspense
boundary. Avoid two nested lazy boundaries for the same navigation.

`NotifySystem.ts` should also be fixed independently:

```ts
const NOTIFY_STORE = 'Notification';

let requested = false;

export const Notify = () => {
  if (requested || !('Notification' in window)) return;
  requested = true;

  if (localStorage.getItem(NOTIFY_STORE)) return;

  Notification.requestPermission()
    .then((permission) => {
      if (permission === 'granted' || permission === 'denied') {
        localStorage.setItem(NOTIFY_STORE, permission);
      }
    })
    .catch(() => {
      // Permission request can fail in restricted browsers; ignore it.
    });
};
```

The current code captures `isNotify` before the request and stores that old value in the callback.
The promise version stores the actual result. The module-level `requested` flag also protects
against StrictMode double effects.

### 3.4 `src/Components/Router.tsx` — split at the route level

Current state:

```tsx
import ListState from './ListStates';
import { State } from './State';
```

Both route components are in the initial bundle. Meanwhile `ListState` lazy-loads `Search`, `Cards`
and `Render`, and `State` lazy-loads `City`. That is the wrong granularity: the router pulls both
pages eagerly, then each page creates extra requests for tiny components.

Recommended shape:

```tsx
import React, { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Loading } from '../Feedback';

const ListState = lazy(() => import('./ListStates'));
const State = lazy(() =>
  import('./State').then((module) => ({ default: module.State }))
);

const Router = () => (
  <Suspense fallback={<Loading />}>
    <Routes>
      <Route path="/" element={<ListState />} />
      <Route path="/estado/:estado" element={<State />} />
    </Routes>
  </Suspense>
);

export { Router as default };
```

Then import `Cards`, `Search`, `RenderResult` and `City` eagerly inside their route chunks. They are
small and above the fold; splitting them only adds latency and fallback flicker.

Expected effect: fewer requests on first navigation and a single, predictable Suspense boundary per
route.

### 3.5 `src/Components/ListStates/ListState.tsx`

Current state (simplified):

```tsx
const data = useData('estados');
const [info, setInfo] = useState<JSX.Element[]>([]);
const [searchPerformed, setSearchPerformed] = useState(false);

data.sort(getSortData);
const renderData = data.map((item: TCard) => getCards(item));

useEffect(() => setInfo(renderData), [data]);
```

Issues:

- `data.sort` mutates the array returned by the hook during render.
- `info` is derived state. The effect adds an extra render and can show stale results.
- `renderData` is rebuilt on every render, even when nothing changed.
- Searching uses `new RegExp(value, 'gi')`, which can throw on invalid input.
- `getCards` passes `link={() => e}`, a new function per card per render.
- `Search`, `Cards` and `RenderResult` are micro-lazy.
- The sort comparator is not locale-aware (`a.nome > b.nome`).

Recommended shape:

```tsx
import React, { useDeferredValue, useMemo, useState } from 'react';
import { TCard } from '../../types';
import { Loading, Warning } from '../Feedback';
import { useData } from '../../hooks';
import Cards from '../Cards';
import Search from '../Search';

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');

export const ListState = () => {
  const { data, loading, error } = useData<TCard>('estados');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);

  const sortedData = useMemo(
    () => [...data].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [data]
  );

  const filteredData = useMemo(() => {
    const term = normalize(deferredQuery.trim());
    if (!term) return sortedData;
    return sortedData.filter((item) => normalize(item.nome).includes(term));
  }, [sortedData, deferredQuery]);

  const isStale = query !== deferredQuery;
  const hasQuery = query.trim().length > 0;

  return (
    <div className="mercury-page">
      <header className="mercury-header">
        <h1 className="mercury-title" data-testid="title-list-state">
          Estados do Brasil
        </h1>
        <Search value={query} onValueChange={setQuery} />
      </header>

      <hr className="mercury-divider" />

      <div
        className="mercury-grid"
        data-testid="render-result"
        aria-busy={isStale || loading}
        style={{ opacity: isStale ? 0.6 : 1 }}
      >
        {error ? (
          <Warning />
        ) : loading ? (
          <Loading />
        ) : filteredData.length > 0 ? (
          filteredData.map((item) => (
            <Cards
              key={item.id}
              nome={item.nome}
              sigla={item.sigla}
              regiao={item.regiao.nome}
            />
          ))
        ) : hasQuery ? (
          <Warning />
        ) : (
          <Loading />
        )}
      </div>
    </div>
  );
};
```

This removes `info`, `searchPerformed` and the effect entirely. `useDeferredValue` keeps typing
responsive while the filtered list catches up. `useMemo` makes the expensive sort/filter work happen
only when its inputs change.

Optional: dim the stale list only when filtering, not during the initial load. The `opacity` example
is intentionally simple.

### 3.6 `src/Components/State/State.tsx`

Current state:

- `useData` is called without a `param` dependency inside the hook.
- Filtering reconstructs a `RegExp` on every keystroke and throws on invalid patterns.
- `renderData` is rebuilt on every render.
- Every visible `City` re-renders when `visibleCount` changes.
- The DOM grows without bound as the user scrolls.
- `InfiniteScroll` receives `dataLength={visibleCount}` instead of the number of rendered items.
- The search reset is an effect that causes an extra render.

Recommended shape:

```tsx
import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';
import { Link, useParams } from 'react-router-dom';

import { Loading, Warning } from '../Feedback';
import { BackIcon } from '../Icons/BackIcon';
import Search from '../Search';
import City from '../City';
import { useData } from '../../hooks';
import { InfoData } from '../../types/interfaces';

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');

const PAGE_SIZE = 20;

const State = () => {
  const { estado } = useParams();
  const { data, loading, error } = useData<InfoData>(
    `estados/${estado}/municipios`
  );
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filteredData = useMemo(() => {
    const term = normalize(deferredQuery.trim());
    if (!term) return data;
    return data.filter((item) => normalize(item.nome).includes(term));
  }, [data, deferredQuery]);

  const visibleData = useMemo(
    () => filteredData.slice(0, visibleCount),
    [filteredData, visibleCount]
  );

  const handleSearch = (value: string) => {
    setQuery(value);
    setVisibleCount(PAGE_SIZE);
  };

  const next = useCallback(() => {
    setVisibleCount((current) =>
      Math.min(current + PAGE_SIZE, filteredData.length)
    );
  }, [filteredData.length]);

  return (
    <div className="mercury-page mercury-page--detail">
      <Link to="/" className="mercury-back-link">
        <BackIcon />
        voltar para os estados
      </Link>

      <header className="mercury-header">
        <h1 className="mercury-title">Municípios do {estado?.toUpperCase()}</h1>
        <Search
          value={query}
          onValueChange={handleSearch}
          placeholder="Buscar município ..."
        />
      </header>

      <hr className="mercury-divider" />

      {error ? (
        <Warning />
      ) : loading ? (
        <Loading />
      ) : filteredData.length === 0 ? (
        <Warning />
      ) : (
        <InfiniteScroll
          dataLength={visibleData.length}
          next={next}
          hasMore={visibleCount < filteredData.length}
          loader={<Loading />}
          scrollThreshold={0.95}
        >
          <div className="mercury-city-list">
            {visibleData.map((info) => (
              <City
                key={info.id}
                nome={info.nome}
                mesorregiao={info.microrregiao.nome}
              />
            ))}
          </div>
        </InfiniteScroll>
      )}
    </div>
  );
};

export { State };
```

Key points:

- `useDeferredValue` separates the urgent input update from the potentially heavy list filter.
- `handleSearch` resets pagination immediately, so no reset effect is needed.
- `visibleData` is memoized; `City` should also be memoized.
- `dataLength` now matches the actual number of rendered rows.
- Error and loading states are explicit instead of an infinite "Baixando..." fallback.

For very large result sets, add virtualization. The current approach still creates every loaded row
in the DOM. `@tanstack/react-virtual` or `react-virtuoso` would keep only the visible window mounted.
This is the single biggest structural performance improvement for the detail page.

### 3.7 `src/Components/Cards/Cards.tsx`

Current state:

```tsx
useEffect(() => ScrollReveal().reveal('.mercury-card'), []);
```

Each `Cards` instance creates a new ScrollReveal instance, and each instance queries **all** cards.
With 27 states, that is 27 instances × 27 elements of work, plus 27 animation observers.

Recommended options:

**Option A — one instance in the parent (smallest change):**

```tsx
// ListState.tsx
const gridRef = useRef<HTMLDivElement>(null);

useEffect(() => {
  if (!gridRef.current || filteredData.length === 0) return;

  const reveal = ScrollReveal();
  reveal.reveal(gridRef.current.querySelectorAll('.mercury-card'));

  return () => reveal.destroy();
}, [filteredData]);
```

Remove the effect from `Cards`. Use the same `gridRef` on the grid container.

**Option B — remove ScrollReveal entirely:**

```scss
.mercury-card {
    animation: mercury-card-in 320ms ease both;
}

@keyframes mercury-card-in {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: translateY(0); }
}

@media (prefers-reduced-motion: reduce) {
    .mercury-card { animation: none; }
}
```

Option B removes a 16.6 KB minified dependency, eliminates the O(n²) work, and respects
`prefers-reduced-motion`. For a portfolio app, it is the better trade-off.

Other `Cards` changes:

- Remove the `link` prop. `link={() => e}` returns the event and has no effect; it also creates a new
  function every render, which prevents `React.memo` from helping.
- Wrap the component in `memo` if the list can grow:

```tsx
export const Cards = memo(function Cards({ nome, sigla, regiao }: ICards) {
  return (/* ... */);
});
```

- Keep `MapIcon` and `ChevronIcon` at module scope (already done). That is correct.

### 3.8 `src/Components/City/City.tsx`

`City` is pure and receives primitive props. It is the best `memo` candidate in the app because the
detail page can render thousands of rows.

```tsx
import React, { memo } from 'react';
import { ICity } from '../../types';

const City = memo(function City({ nome, mesorregiao }: ICity) {
  return (
    <article className="mercury-city" data-testid="city">
      <span className="mercury-city__name">{nome}</span>
      <span className="mercury-city__divider" aria-hidden="true" />
      <span className="mercury-city__region">{mesorregiao}</span>
    </article>
  );
});

export { City };
```

Add CSS containment so off-screen rows skip layout and paint:

```scss
.mercury-city {
    content-visibility: auto;
    contain-intrinsic-size: auto 48px;
}
```

This is a cheap complement to virtualization, not a replacement for it.

### 3.9 `src/Components/Search/Search.tsx`

Current state:

- It accepts a keyboard handler (`onKeyUp`), so filtering only happens on key release.
- It is lazy-loaded by both pages.
- It rebuilds `inputProps` every render.
- It has a good `aria-label`.

Recommended shape:

```tsx
import React, { ChangeEvent, memo } from 'react';
import { SearchIcon } from '../Icons/SearchIcon';

interface SearchProps {
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
}

export const Search = memo(function Search({
  value,
  onValueChange,
  placeholder = 'Buscar estado...',
}: SearchProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onValueChange(event.target.value);
  };

  return (
    <div className="mercury-search-container">
      <input
        type="search"
        value={value}
        onChange={handleChange}
        className="mercury-search"
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
      />
      <SearchIcon />
    </div>
  );
});
```

`memo` is useful here because the list re-renders when pagination changes but the search value and
the state setter do not. If you add a visible `<label>`, use `useId` for the input id:

```tsx
const id = useId();
<label htmlFor={id}>Buscar</label>
<input id={id} ... />
```

React 19.2 changed the `useId` prefix to `_r_`; no current test snapshots depend on it.

### 3.10 `src/Components/Render/Render.tsx`

This component only wraps children in a `div`:

```tsx
export const RenderResult: React.FC<RenderResultProps> = ({ children }) => (
  <div className="mercury-grid" data-testid="render-result">{children}</div>
);
```

Recommendation: use the `div` directly in `ListState` (as in §3.5) or import it eagerly. Lazy-loading
a wrapper this small is pure request overhead. Delete the lazy import; keep the component only if it
is useful for test id/class consistency.

### 3.11 `src/Components/Feedback/Feedback.tsx`

The components are fine. Two accessibility improvements:

```tsx
const Loading = () => (
  <div
    className="mercury-feedback mercury-feedback--loading"
    role="status"
    aria-live="polite"
  >
    Baixando os dados...
  </div>
);

const Warning = () => (
  <div
    className="mercury-feedback mercury-feedback--warning"
    role="alert"
  >
    Nenhum dado coincide com a sua busca...
  </div>
);
```

`role="alert"` is assertive and should be reserved for warnings/errors. Loading is a status update,
not an alert. If the warning is also used for API errors, consider accepting a `message` prop so the
text is accurate.

### 3.12 `src/Components/Icons/*`

No changes needed. Both icons are module-scope components, use `aria-hidden`, and are cheap. Do not
wrap them in `memo`; they render once per item and have no props.

### 3.13 `src/hooks/useData.ts`

Current state:

```tsx
export const useData = (param: string) => {
    const [data, setData] = useState<[]>([]);

    useEffect(() => {
        (async () => {
            const { data } = await instanceAPI.get(param);
            setData(data);
        })();
    }, []);

    return data;
};
```

Issues:

- `param` is missing from the dependency array. If `State` stays mounted while `:estado` changes,
  the municipalities are not refetched.
- No cancellation. A slow response from a previous state can overwrite a newer one.
- No error state. A failed request leaves the UI loading forever.
- `useState<[]>` is an empty tuple type, not a useful array type.
- No cache; going back to a state refetches the same static data.

Recommended shape:

```tsx
import { useEffect, useState } from 'react';
import { instanceAPI } from '../service/RequestAPI';

export interface UseDataResult<T> {
  data: T[];
  loading: boolean;
  error: Error | null;
}

export function useData<T>(param: string): UseDataResult<T> {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError(null);
    setData([]);

    instanceAPI
      .get<T[]>(param, { signal: controller.signal })
      .then((response) => {
        setData(response.data);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause : new Error('Request failed'));
        setLoading(false);
      });

    return () => controller.abort();
  }, [param]);

  return { data, loading, error };
}
```

Optional additions:

- **Cache** static IBGE responses in a module-level `Map` keyed by `param`. Seed state from the cache
  and skip the request on repeat visits.
- **Generic response type** instead of `T[]` if an endpoint ever returns an object.
- **Retry** with exponential backoff for transient failures.

React 19 alternative: `use()` + Suspense. It can remove the `useEffect` and loading state:

```tsx
const cache = new Map<string, Promise<unknown>>();

function getData<T>(path: string): Promise<T> {
  let promise = cache.get(path) as Promise<T> | undefined;
  if (!promise) {
    promise = instanceAPI.get<T>(path).then((response) => response.data);
    cache.set(path, promise);
    promise.catch(() => cache.delete(path));
  }
  return promise;
}

// In a component:
const data = use(getData<TCard[]>('estados'));
```

Caveats:

- the promise must be created outside render and cached, otherwise React warns;
- the component must be inside a Suspense boundary;
- a rejected promise needs an Error Boundary and a cache eviction path;
- this is an optional experiment, not a requirement for the upgrade.

### 3.14 `src/service/RequestAPI.ts`

Current state:

```ts
const instanceAPI = axios.create({
    baseURL: 'https://servicodados.ibge.gov.br/api/v1/localidades/',
    headers: { 'X-Custom-Header': 'tmx-mercury' },
});
```

The custom header is not a CORS-safelisted header, so the browser sends an `OPTIONS` preflight before
the GET. That adds a full round trip to the first data load. Remove it unless the API actually needs
it.

Minimal change:

```diff
- headers: { 'X-Custom-Header': 'tmx-mercury' },
+ headers: { Accept: 'application/json' },
```

`Accept` is CORS-safelisted and does not trigger a preflight.

Optional: replace axios with native `fetch` and pass `AbortSignal` through:

```ts
const BASE_URL = 'https://servicodados.ibge.gov.br/api/v1/localidades';

export async function requestAPI<T>(
  path: string,
  signal?: AbortSignal
): Promise<T> {
  const response = await fetch(`${BASE_URL}/${path}`, {
    signal,
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`IBGE API error: ${response.status}`);
  }

  return response.json() as Promise<T>;
}
```

This removes axios from the bundle. The IBGE endpoints are simple GETs, so there is little lost.

### 3.15 `src/App.scss`

Recommended additions:

```scss
.mercury-card {
    content-visibility: auto;
    contain-intrinsic-size: auto 142px;
}

.mercury-city {
    content-visibility: auto;
    contain-intrinsic-size: auto 48px;
}

@media (prefers-reduced-motion: reduce) {
    .mercury-card,
    .mercury-card__action {
        animation: none;
        transition: none;
    }
}
```

Notes:

- `content-visibility: auto` lets the browser skip rendering work for off-screen list items. It is
  most effective on the municipality list.
- Test scrollbar/scroll anchoring behavior in Chrome, Firefox and Safari after adding it.
- Do not add `will-change` to every card; it can increase memory and create unnecessary layers.

### 3.16 `package.json` and bundle hygiene

Unused at runtime:

- `bootstrap` — the app loads Bootstrap CSS from the CDN URL in `src/contants.ts`; the npm package is
  not imported.
- `react-bootstrap` — not imported in `src/`.
- `react-lazy-load-component` — not imported in `src/` and peers on React 16.
- `@types/react-router-dom` — wrong major; remove after the React 19 upgrade.

Replaceable:

- `scrollreveal` — 16.6 KB minified; CSS animation or IntersectionObserver can replace it.
- `axios` — only `RequestAPI.ts` uses it; native `fetch` is enough for a single GET.
- `react-scripts@0.0.0` — not used by the webpack scripts, but referenced by
  `src/react-app-env.d.ts` and `eslintConfig`. Treat as a separate cleanup.

Do **not** move build-time packages (`webpack`, `webpack-cli`, `ts-node`, loaders) to
`devDependencies` without changing the Dockerfile. The image sets `NODE_ENV=production` before
`npm install`, so a production install may omit the tools needed to start the dev server. Use a
multi-stage build or `npm install --include=dev` first.

---

## 4. React 19 hooks: where they fit

| API | Fit for this app | Use it for | Do not use it for |
|---|---|---|---|
| `useDeferredValue` | **High** | Municipality filtering, state filtering; keep the input urgent. | Network request debouncing; it does not reduce requests. |
| `useTransition` | **Medium** | Non-urgent list updates or navigation if a custom control triggers them. | A controlled input value; wrapping the input state update in a transition makes typing lag. |
| `use()` + Suspense | **Medium/optional** | Cached reads of static IBGE data; a clean Suspense data story. | Promises created during render; uncached requests on every render. |
| `useLayoutEffect` | **High** | Attaching the shadow root before paint. | Data fetching or anything that can be deferred. |
| `useId` | **Low/medium** | A visible label for the search input. | Snapshot tests that assume a specific prefix. |
| `useEffectEvent` | **Not needed today** | Future effect callbacks that need the latest props without re-running the effect. | Ordinary event handlers. |
| `useOptimistic` | **Not applicable** | Future mutations (favorites, saved states). | Read-only search filtering. |
| `useActionState` | **Not applicable** | Future forms (contact, filters with server actions). | Current key-up search. |
| `useFormStatus` | **Not applicable** | Future form submit buttons. | Current app. |
| `<Activity>` (19.2) | **Optional** | Preserve search/scroll state when navigating away from the list. | Hiding content that should unmount and release resources. |
| `<ViewTransition>` (19.3) | **Optional** | Route/card transitions. | Performance-critical work; it is a UX feature. |
| `preconnect` / `preload` (19) | **High** | IBGE API and font hosts. | Same-origin resources (already connected). |
| React Compiler | **Optional later** | Automatic memoization after render-phase side effects are removed. | Code that mutates props/state during render; fix those first. |

### 4.1 `useDeferredValue` example

```tsx
const [query, setQuery] = useState('');
const deferredQuery = useDeferredValue(query);
const isStale = query !== deferredQuery;
```

Keep `setQuery` urgent; use `deferredQuery` for the expensive filter. The list can dim while stale.
This is a better fit than a fixed debounce because it adapts to the device and is interruptible.

### 4.2 `useTransition` example

Use it when the update is not tied to a controlled input:

```tsx
const [isPending, startTransition] = useTransition();

const clearFilters = () => {
  startTransition(() => {
    setQuery('');
    setVisibleCount(PAGE_SIZE);
  });
};
```

Do not do this:

```tsx
// Input will lag behind the user's typing.
onChange={(event) => startTransition(() => setQuery(event.target.value))}
```

### 4.3 `use()` example

```tsx
const data = use(getData<TCard[]>('estados'));
```

This is a good demo for a React 19 portfolio app, but it changes error handling, caching and retry
semantics. Treat it as a separate experiment after the runtime upgrade.

### 4.4 `<Activity>` example

If preserving the list state on back navigation matters:

```tsx
<Activity mode={location.pathname === '/' ? 'visible' : 'hidden'}>
  <ListState />
</Activity>
```

This keeps the hidden list mounted and defers its updates. Test interactions with React Router and
the scroll position before adopting it; it is not a drop-in replacement for route unmounting in every
case.

### 4.5 React 19 resource preloading

```tsx
import { preconnect } from 'react-dom';

function App() {
  preconnect('https://servicodados.ibge.gov.br');
  preconnect('https://fonts.googleapis.com');
  preconnect('https://fonts.gstatic.com');
  // ...
}
```

`preconnect` can be called during render, in an effect or in an event handler. It is deduplicated.
For the two Google Fonts hosts, consider a `preload` for the actual font file only if the font is
critical to first paint.

---

## 5. Recommended implementation order

### PR A — correctness, no new dependencies

1. Fix `useData` (`[param]`, abort, loading/error).
2. Remove `data.sort` mutation and derived `info` state in `ListState`.
3. Replace regex filtering with normalized `includes` in both pages.
4. Move `Notify()` to an effect and fix the permission promise.
5. Make the shadow-root effect idempotent; move Suspense inside the portal.
6. Replace `basename={location.pathname}` with a stable base path.
7. Update tests for the changed `useData`, `Search`, `Cards` and `Entry` props.

Acceptance: `tsc`, 9/9 tests, build; manual smoke test of list, state, search and back navigation.

### PR B — performance, still no React 19-only APIs

1. Route-level `lazy`; remove micro-lazy imports.
2. `memo(City)`, memoized `visibleData`, `dataLength` fix.
3. ScrollReveal once per list, or replace it with CSS.
4. Remove the `Cards` `link` prop and the `Render` lazy wrapper.
5. Add `content-visibility` / `contain-intrinsic-size`.
6. Remove the custom request header.

Acceptance: same tests plus a production build; compare bundle size and Lighthouse/Profiler results.

### PR C — React 19 features

1. `useDeferredValue` in both search pages.
2. `preconnect` in `App`.
3. Optional route metadata (`<title>`), `Activity`, `ViewTransition`.
4. Optional `use()` + Suspense data experiment.
5. Optional virtualization for the municipality list.

Acceptance: interaction tests (typing, filtering, infinite scroll), reduced-motion check, browser
smoke test.

### PR D — cleanup

1. Replace axios with `fetch`, or keep axios and document why.
2. Remove `scrollreveal`, `bootstrap`, `react-bootstrap`, `react-lazy-load-component`.
3. Move test-only packages to `devDependencies`; fix the Docker install strategy first.
4. Evaluate React Compiler after render-phase side effects are gone.

---

## 6. Measurement plan

Do not rely on intuition for the P1 items. Measure before and after:

- **Bundle:** `webpack-bundle-analyzer` or `source-map-explorer`; record the initial route size and
  the vendor chunk. The current build reports roughly 338 KiB of JS assets, including a 275 KiB
  vendor group.
- **Runtime:** React DevTools Profiler for `ListState` and `State`; check render counts when typing
  and when loading the next page.
- **React 19.2 performance tracks:** Chrome DevTools → Performance → React Scheduler/Components
  tracks.
- **Network:** confirm the IBGE request no longer sends an `OPTIONS` preflight after removing
  `X-Custom-Header`.
- **DOM:** in the detail page, inspect the number of `.mercury-city` nodes after several scroll
  batches. If it grows into the thousands, virtualization is justified.

Useful dev-only additions:

```bash
npm install -D webpack-bundle-analyzer
```

```ts
// webpack.prod.ts (optional, only when ANALYZE=1)
const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');
plugins: process.env.ANALYZE ? [new BundleAnalyzerPlugin()] : []
```

---

## 7. What not to do

- **Do not enable StrictMode before fixing the shadow-root effect and `Notify()`.** It will surface
  real bugs, but the current effect is not idempotent.
- **Do not wrap every component in `memo` or every value in `useMemo`.** `City` and `Cards` benefit;
  `Feedback`, icons and tiny wrappers do not.
- **Do not use `useDeferredValue` to reduce network requests.** It defers rendering, not fetching.
- **Do not put `setQuery` for a controlled input inside `startTransition`.** The input will lag.
- **Do not use `use()` with promises created during render.** Cache the promise outside render.
- **Do not use `useOptimistic`, `useActionState` or `useFormStatus` without a mutation/form.** They
  are not general-purpose performance hooks.
- **Do not virtualize the 27-state grid.** It is not worth the complexity. Reserve virtualization
  for the municipality list.
- **Do not remove `singleton` from the Module Federation React config.** Duplicate React copies are
  a hooks correctness problem.
- **Do not move build tools to `devDependencies` without fixing the Docker production install.**

---

## 8. Summary

The app is small and mostly presentational, so the biggest wins are not exotic React 19 APIs. They
are:

1. **Stop doing work during render** (sort mutation, `Notify()`, derived state).
2. **Fetch correctly** (`[param]`, abort, error/loading, cache).
3. **Split at the route level**, not around 5-line components.
4. **Stop creating one ScrollReveal instance per card.**
5. **Memoize the long municipality row and add CSS containment.**
6. **Defer the filter, not the input.**
7. **Remove the CORS-preflight header and the dead dependencies.**

After those are in place, `useDeferredValue`, `preconnect`, `use()` and `<Activity>` are natural
React 19 additions rather than compensations for structural problems.
