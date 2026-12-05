import React from 'react';
import '@testing-library/jest-dom';

import { State } from './State';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useData } from '../../hooks';
import { InfoData } from '../../types/interfaces';

jest.mock('../../hooks/useData');

const cities: InfoData[] = Array.from({ length: 22 }, (_, index) => ({
    id: index + 1,
    nome: `Cidade ${index + 1}`,
    microrregiao: { nome: 'Região teste' },
}));

const renderState = (result: { data: InfoData[]; loading: boolean; error: Error | null }) => {
    (useData as jest.Mock).mockReturnValue(result);

    return render(
        <MemoryRouter initialEntries={['/estado/sp']}>
            <Routes>
                <Route
                    path="/estado/:estado"
                    element={
                        <React.Suspense fallback={<div>Loading municipalities...</div>}>
                            <State />
                        </React.Suspense>
                    }
                />
            </Routes>
        </MemoryRouter>
    );
};

test('shows the selected state and initially renders one page of municipalities', async () => {
    renderState({ data: cities, loading: false, error: null });

    expect(await screen.findByRole('heading', { name: 'Municípios do SP' })).toBeInTheDocument();
    expect(screen.getByText('voltar para os estados')).toBeInTheDocument();
    expect(await screen.findAllByTestId('city')).toHaveLength(20);
    expect(useData).toHaveBeenCalledWith('estados/sp/municipios');
});

test('filters municipalities and displays additional results when scrolled', async () => {
    renderState({ data: cities, loading: false, error: null });

    expect(await screen.findAllByTestId('city')).toHaveLength(20);
    fireEvent.scroll(window);
    await waitFor(() => expect(screen.getAllByTestId('city')).toHaveLength(22));

    fireEvent.change(screen.getByPlaceholderText('Buscar município ...'), {
        target: { value: 'Cidade 22' },
    });
    expect(await screen.findAllByTestId('city')).toHaveLength(1);
    expect(screen.getByText('Cidade 22')).toBeInTheDocument();
});

test('shows loading, empty-result, and request-failure feedback', () => {
    const { rerender } = renderState({ data: [], loading: true, error: null });
    expect(screen.getByText('Baixando os dados...')).toBeInTheDocument();

    (useData as jest.Mock).mockReturnValue({ data: [], loading: false, error: null });
    rerender(
        <MemoryRouter initialEntries={['/estado/sp']}>
            <Routes>
                <Route
                    path="/estado/:estado"
                    element={
                        <React.Suspense fallback={<div>Loading municipalities...</div>}>
                            <State />
                        </React.Suspense>
                    }
                />
            </Routes>
        </MemoryRouter>
    );
    expect(screen.getByText('Nenhum dado coincide com a sua busca...')).toBeInTheDocument();

    (useData as jest.Mock).mockReturnValue({
        data: [],
        loading: false,
        error: new Error('offline'),
    });
    rerender(
        <MemoryRouter initialEntries={['/estado/sp']}>
            <Routes>
                <Route
                    path="/estado/:estado"
                    element={
                        <React.Suspense fallback={<div>Loading municipalities...</div>}>
                            <State />
                        </React.Suspense>
                    }
                />
            </Routes>
        </MemoryRouter>
    );
    expect(screen.getByText('Não foi possível carregar os dados.')).toBeInTheDocument();
});
