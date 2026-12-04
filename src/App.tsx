import React, { Suspense, useLayoutEffect, useRef, useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { Loading } from './Components/Feedback'
import Entry from './Components/Entry'
import { createPortal } from 'react-dom'
import { APP } from './contants'
import styles from './App.scss'

export type AppProps = {
    basename?: string;
}

const normalizeBasename = (value: string) => value.replace(/\/+$/, '') || '/';

// Build-time deploy path. It stays stable across routes, unlike location.pathname.
const DEPLOY_BASENAME = normalizeBasename(process.env.PUBLIC_URL || '/');

const App = ({ basename = DEPLOY_BASENAME }: AppProps) => {

    const hostRef = useRef<HTMLElement>(null);
    const [shadowRoot, setShadowRoot] = useState<ShadowRoot | null>(null)

    useLayoutEffect(() => {
        const host = hostRef.current;
        if (!host) return;

        const isNewRoot = !host.shadowRoot;
        const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });

        if (!root.hasChildNodes()) {
            root.innerHTML = APP.LINK_STYLE ?? '';

            const styleElement = document.createElement('style');
            styleElement.textContent = styles;
            root.appendChild(styleElement);
        }

        setShadowRoot(root);

        if (isNewRoot) {
            const event = new CustomEvent("shadowroot-created");
            host.dispatchEvent(event);
        }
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
    )
}

export default App
