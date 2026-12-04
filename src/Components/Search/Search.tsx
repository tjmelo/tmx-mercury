import React, { ChangeEvent } from 'react';
import { SearchIcon } from '../Icons/SearchIcon';

interface SearchProps {
    value: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
}

export const Search: React.FC<SearchProps> = ({
    value,
    onValueChange,
    placeholder = 'Buscar estado...',
}): React.JSX.Element => {
    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onValueChange(event.target.value);
    };

    return (
        <div className="mercury-search-container">
            <input
                type="text"
                value={value}
                onChange={handleChange}
                className="mercury-search"
                placeholder={placeholder}
                aria-label={placeholder}
                autoComplete="off"
                spellCheck={false}
            />
            <SearchIcon />
        </div>
    );
};
