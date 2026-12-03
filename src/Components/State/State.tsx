import React, { lazy, useEffect, useMemo, useState } from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';
import { Link, useParams } from 'react-router-dom';

import { Loading, Warning } from '../Feedback/Feedback';
import { BackIcon } from '../Icons/BackIcon';
import Search from '../Search';
import { useData } from '../../hooks';
import { InfoData } from '../../types/interfaces';

const City = lazy(() => import('../City'));

const normalize = (value: string) =>
    value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('pt-BR');

const PAGE_SIZE = 20;

const State = () => {
    const { estado } = useParams();
    const { data, loading, error } = useData<InfoData>(`estados/${estado}/municipios`);
    const [query, setQuery] = useState('');
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

    const filteredData = useMemo(() => {
        const term = normalize(query.trim());

        if (!term) return data;

        return data.filter((item) => normalize(item.nome).includes(term));
    }, [data, query]);

    useEffect(() => {
        setVisibleCount(PAGE_SIZE);
    }, [filteredData]);

    const renderData = filteredData
        .slice(0, visibleCount)
        .map((info: InfoData) => (
            <City key={info.id} nome={info.nome} mesorregiao={info.microrregiao.nome} />
        ));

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
                    onValueChange={setQuery}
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
                    dataLength={visibleCount}
                    next={() =>
                        setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredData.length))
                    }
                    hasMore={visibleCount < filteredData.length}
                    loader={<Loading />}
                    scrollThreshold={0.95}
                >
                    <div className="mercury-city-list">{renderData}</div>
                </InfiniteScroll>
            )}
        </div>
    );
};

export { State };
