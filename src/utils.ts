let savedStyleElement: HTMLStyleElement | null = null;

const setStyleElement = (element: HTMLStyleElement | null = null) => {
  savedStyleElement = element;
}

const rootStyle = () => savedStyleElement;

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');

export { normalize, rootStyle, setStyleElement };
export default setStyleElement;
