import { Notify } from './NotifySystem';

describe('Should render NotifySystem', () => {
    const getItem = jest.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => undefined);

    global.Notification = jest.fn() as unknown as typeof Notification;
    Notification.requestPermission = jest.fn().mockResolvedValue('granted');

    afterEach(() => {
        getItem.mockClear();
        setItem.mockClear();
    });

    it('Should render Notify', async () => {
        Notify();

        await Promise.resolve();

        expect(setItem).toHaveBeenCalledWith('Notification', 'granted');
    });
});
