/**
 * Starts Branding on the login page.
 *
 * A plain script from the metadata app > client > scriptList: before login EspoCRM has
 * no metadata in the browser, so view setup handlers do not work on the login page.
 */
(() => {
    const WAIT_CLASS = 'branding-is-loading';

    /** The system logo is hidden while the state loads, but not longer. */
    const MAX_WAIT = 1500;

    const root = document.documentElement;

    let panel = null;

    const start = () => {
        const stopWait = () => root.classList.remove(WAIT_CLASS);

        root.classList.add(WAIT_CLASS);
        setTimeout(stopWait, MAX_WAIT);

        Espo.loader.require(
            'mc-branding:helpers/scene',
            scene => scene.startLogin().then(stopWait),
            stopWait
        );
    };

    // The login page appears after logout too, without a page reload.
    // Core makes a new panel on each render and on the two-factor step.
    new MutationObserver(() => {
        const found = document.getElementById('login');

        if (found === panel) {
            return;
        }

        panel = found;

        if (panel) {
            start();
        }
    }).observe(root, {childList: true, subtree: true});
})();
