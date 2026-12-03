import React from 'react';

import '@testing-library/jest-dom';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';

import { ListState } from './ListState';
import { useData } from '../../hooks';
import { TCard } from '../../types';

jest.mock('../../hooks/useData');

const useDataTest: TCard[] = [
    {
        id: 1,
        nome: 'teste',
        sigla: 'ts',
        regiao: { nome: 'teste regiao' },
    },
    {
        id: 2,
        nome: 'teste2',
        sigla: 'ts',
        regiao: { nome: 'teste regiao' },
    },
];

jest.mock('../Search', () => ({
    __esModule: true,
    default: ({
        value,
        onValueChange,
    }: {
        value: string;
        onValueChange: (value: string) => void;
    }) => (
        <input
            aria-label="search"
            type="text"
            value={value}
            onChange={(event) => onValueChange(event.target.value)}
        />
    ),
}));

test('Should render component <StateList />', async () => {
    // do
    (useData as jest.Mock).mockReturnValue({
        data: useDataTest,
        loading: false,
        error: null,
    });
    render(
        <BrowserRouter>
            <ListState />
        </BrowserRouter>
    );

    // then
    expect(await screen.findAllByTestId('cards')).toHaveLength(useDataTest.length);

    // filtering with a plain substring must not throw (the old RegExp did)
    fireEvent.change(screen.getByLabelText('search'), { target: { value: 'teste2' } });

    await waitFor(() => expect(screen.getAllByTestId('cards')).toHaveLength(1));
});
