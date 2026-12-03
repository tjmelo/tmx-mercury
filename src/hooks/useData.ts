import { useEffect, useState } from 'react';
import { instanceAPI } from '../service/RequestAPI';

export interface UseDataResult<T> {
    data: T[];
    loading: boolean;
    error: Error | null;
}

export const useData = <T>(param: string): UseDataResult<T> => {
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
};
