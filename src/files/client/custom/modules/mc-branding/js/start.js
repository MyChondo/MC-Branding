/**
 * Starts Branding on the login page and in the CRM.
 *
 * A plain script from the metadata app > client > scriptList:
 * - before login EspoCRM has no metadata in the browser, so view setup handlers do not work;
 * - EspoCRM does not wait for this script. If Branding fails, the login page and the CRM still work.
 */
(() => {
    const WAIT_CLASS = 'branding-is-loading';

    /** The system logo is hidden while the state loads, but not longer. */
    const MAX_WAIT = 1500;

    const root = document.documentElement;

    let shown = null;

    const start = mode => {
        const stopWait = () => root.classList.remove(WAIT_CLASS);

        root.classList.add(WAIT_CLASS);
        setTimeout(stopWait, MAX_WAIT);

        Espo.loader.require(
            'mc-branding:helpers/scene',
            scene => scene.start(mode)
                .catch(e => console.error('Branding:', e))
                .then(stopWait),
            stopWait
        );
    };

    // Core changes the login page and the CRM without a page reload, and makes a new login panel
    // or navbar on each render.
    new MutationObserver(() => {
        const panel = document.getElementById('login');
        const found = panel ?? document.querySelector('#navbar > .navbar');

        if (found === shown) {
            return;
        }

        shown = found;

        if (found) {
            start(panel ? 'login' : 'crm');
        }
    }).observe(root, {childList: true, subtree: true});
})();
