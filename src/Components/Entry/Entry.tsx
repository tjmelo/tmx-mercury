import React, { Suspense, lazy, useEffect } from 'react';
import { Notify } from '../../service/NotifySystem';
import { Loading } from '../Feedback';

const Router = lazy(() => import('../Router'));

const Entry = () => {
    useEffect(() => {
        Notify();
    }, []);

    return (
        <section>
            <Suspense fallback={<Loading />}>
                <Router />
            </Suspense>
        </section>
    );
};

export default Entry;
