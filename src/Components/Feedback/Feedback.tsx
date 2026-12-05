import React, { ReactNode } from 'react';

const Loading = (): React.JSX.Element => {
    return (
        <div className="mercury-feedback mercury-feedback--loading" role="alert">
            Baixando os dados...
        </div>
    );
};

interface WarningProps {
    children?: ReactNode;
}

const Warning = ({ children = 'Nenhum dado coincide com a sua busca...' }: WarningProps): React.JSX.Element => {
    return (
        <div className="mercury-feedback mercury-feedback--warning" role="alert">
            {children}
        </div>
    );
};

export { Loading, Warning };
