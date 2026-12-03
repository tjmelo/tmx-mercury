import React, { Suspense, lazy, useMemo, useState } from 'react';
import { TCard } from '../../types';
import { Loading, Warning } from '../Feedback/Feedback';
import { useData } from '../../hooks';

const Cards = lazy(() => import('../Cards'));
const Search = lazy(() => import('../Search'));
const RenderResult = lazy(() => import('../Render'));

const normalize = (value: string) =>
    value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('pt-BR');

export const ListState = () => {
    const { data, loading, error } = useData<TCard>('estados');
    const [query, setQuery] = useState('');

    const sortedData = useMemo(
        () => [...data].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
        [data]
    );

    const filteredData = useMemo(() => {
        const term = normalize(query.trim());

        if (!term) return sortedData;

        return sortedData.filter((item) => normalize(item.nome).includes(term));
    }, [sortedData, query]);

    return (
        <Suspense fallback={<Loading />}>
            <div className="mercury-page">
                <header className="mercury-header">
                    <h1 className="mercury-title" data-testid="title-list-state">
                        Estados do Brasil
                    </h1>
                    <Search value={query} onValueChange={setQuery} />
                </header>
                <hr className="mercury-divider" />
                <RenderResult>
                    {error ? (
                        <Warning />
                    ) : loading ? (
                        <Loading />
                    ) : filteredData.length === 0 ? (
                        <Warning />
                    ) : (
                        filteredData.map((item) => (
                            <Cards
                                key={item.id}
                                nome={item.nome}
                                sigla={item.sigla}
                                regiao={item.regiao.nome}
                                link={() => item}
                            />
                        ))
                    )}
                </RenderResult>
            </div>
        </Suspense>
    );
};
