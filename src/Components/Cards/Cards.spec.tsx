import React, { StrictMode } from 'react';
import { Cards } from './Cards';
import { BrowserRouter as Router } from 'react-router-dom';
import { render } from '@testing-library/react';

test('Should render component <Cards />', async () => {
    const { getByTestId } = render(
        <StrictMode>
            <Router>
                <Cards nome={''} sigla={''} regiao={''} link={function (): void {}} />
            </Router>
        </StrictMode>
    );
    const element = getByTestId('cards');
    expect(element).toBeTruthy();
});
