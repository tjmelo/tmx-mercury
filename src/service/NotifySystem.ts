const toNotifyConstants = Object.freeze({
    NOTIFY_DEFAULT: 'default',
    NOTIFY_DENIED: 'denied',
    NOTIFY_GRANTED: 'granted',
    NOTIFY_STORE: 'Notification',
});

let requested = false;

export const Notify = () => {
    if (requested || !('Notification' in window)) return;

    requested = true;

    if (localStorage.getItem(toNotifyConstants.NOTIFY_STORE)) return;

    Notification.requestPermission()
        .then((permission) => {
            if (
                permission === toNotifyConstants.NOTIFY_GRANTED ||
                permission === toNotifyConstants.NOTIFY_DENIED
            ) {
                localStorage.setItem(toNotifyConstants.NOTIFY_STORE, permission);
            }
        })
        .catch(() => {
            // Permission requests can fail in restricted browsers; ignore it.
        });
};
