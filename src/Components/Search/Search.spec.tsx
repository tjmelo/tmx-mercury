import React from 'react';
import { Search } from './Search';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

test('Should render component <Search />', async () => {
    // do
    const onValueChange = jest.fn();
    render(<Search value="" onValueChange={onValueChange} />);

    // then
    const element = screen.getByPlaceholderText('Buscar estado...');
    expect(element).toBeInTheDocument();

    fireEvent.change(element, { target: { value: 'sp' } });
    expect(onValueChange).toHaveBeenCalledWith('sp');
});
