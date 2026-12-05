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
        nome: 'Zebra',
        sigla: 'ts',
        regiao: { nome: 'teste regiao' },
    },
    {
        id: 2,
        nome: 'Acre',
        sigla: 'ts',
        regiao: { nome: 'teste regiao' },
    },
];

jest.mock('../Search', () => ({
    __esModule: true,
    default: ({ value, onValueChange }: { value: string; onValueChange: (value: string) => void }) => (
        <input aria-label="search" type="text" value={value} onChange={event => onValueChange(event.target.value)} />
    ),
}));

test('sorts states and filters them by a plain substring', async () => {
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

    const cards = await screen.findAllByTestId('cards');
    expect(cards).toHaveLength(useDataTest.length);
    expect(cards[0]).toHaveTextContent('Acre');
    expect(cards[1]).toHaveTextContent('Zebra');

    fireEvent.change(screen.getByLabelText('search'), { target: { value: 'cre' } });

    await waitFor(() => expect(screen.getAllByTestId('cards')).toHaveLength(1));
    expect(screen.getByText('Acre')).toBeInTheDocument();
});

test('shows loading and empty-result feedback', () => {
    (useData as jest.Mock).mockReturnValue({
        data: [],
        loading: true,
        error: null,
    });

    const { rerender } = render(
        <BrowserRouter>
            <ListState />
        </BrowserRouter>
    );

    expect(screen.getByText('Baixando os dados...')).toBeInTheDocument();

    (useData as jest.Mock).mockReturnValue({
        data: [],
        loading: false,
        error: null,
    });
    rerender(
        <BrowserRouter>
            <ListState />
        </BrowserRouter>
    );

    expect(screen.getByText('Nenhum dado coincide com a sua busca...')).toBeInTheDocument();
});

test('distinguishes a data loading failure from an empty result', () => {
    (useData as jest.Mock).mockReturnValue({
        data: [],
        loading: false,
        error: new Error('offline'),
    });

    render(
        <BrowserRouter>
            <ListState />
        </BrowserRouter>
    );

    expect(screen.getByText('Não foi possível carregar os dados.')).toBeInTheDocument();
});
