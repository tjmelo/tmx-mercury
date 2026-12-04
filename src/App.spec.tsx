import '@testing-library/jest-dom';

import React, { StrictMode } from 'react';
import { render } from '@testing-library/react';
import App from './App';

jest.mock('./App.scss', () => ({ __esModule: true, default: '.test {}' }));

jest.mock('./Components/Entry', () => {
    const React = require('react');
    const { useLocation } = require('react-router-dom');

    return {
        __esModule: true,
        default: () => {
            const location = useLocation();
            return React.createElement('div', { 'data-testid': 'entry' }, location.pathname);
        },
    };
});

const getHost = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('#tmx-mercury') as HTMLElement;

beforeEach(() => {
    window.history.pushState({}, '', '/');
});

test('mounts the portal inside the shadow root and applies the basename', () => {
    window.history.pushState({}, '', '/tmx-mercury/estado/sp');

    const { container } = render(<App basename="/tmx-mercury" />);
    const host = getHost(container);

    expect(host).toBeInTheDocument();
    expect(host.shadowRoot).not.toBeNull();
    expect(host.shadowRoot?.querySelector('[data-testid="entry"]')).toHaveTextContent(
        '/estado/sp'
    );
});

test('is idempotent when effects run twice', () => {
    const { container } = render(
        <StrictMode>
            <App basename="/" />
        </StrictMode>
    );
    const host = getHost(container);

    expect(host.shadowRoot?.querySelectorAll('style')).toHaveLength(1);
    expect(host.shadowRoot?.querySelectorAll('[data-testid="entry"]')).toHaveLength(1);
});
