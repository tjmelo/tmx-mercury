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

        const fetchData = async () => {
            try {
                const response = await instanceAPI.get<T[]>(param, {
                    signal: controller.signal,
                });

                if (controller.signal.aborted) return;

                setData(response.data);
                setLoading(false);
            } catch (cause) {
                if (controller.signal.aborted) return;

                setError(cause instanceof Error ? cause : new Error('Request failed'));
                setLoading(false);
            }
        };

        fetchData();

        return () => controller.abort();
    }, [param]);

    return { data, loading, error };
};
