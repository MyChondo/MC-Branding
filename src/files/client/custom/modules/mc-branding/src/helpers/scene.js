import Snow from 'mc-branding:helpers/snow';
import isAllowedUrl from 'mc-branding:helpers/link-url';

/**
 * @typedef {{
 *     snow: boolean,
 *     logoId: string|null,
 *     backgroundId: string|null,
 *     links: {text: string, url: string|null}[],
 * }} BrandingState
 */

const REFRESH_INTERVAL = 60 * 60 * 1000;
const REQUEST_TIMEOUT = 15000;
const LOGO_SELECTOR = '#login .logo-container img.logo, #navbar .navbar-logo-container img.logo';

/**
 * Shows the Branding state on the page. One for the whole application:
 * the login page and the CRM change without a page reload.
 */
class Scene {

    /** @type {BrandingState|null} */
    state = null

    /** @type {'login'|'crm'|null} */
    mode = null

    /** @type {Snow|null} */
    snow = null

    constructor() {
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.reducedMotion.addEventListener('change', () => this.updateSnow());

        // The day changes while a tab stays open.
        window.setInterval(() => this.mode && this.refresh(), REFRESH_INTERVAL);
    }

    /**
     * Called for each new login panel.
     *
     * @return {Promise<void>} Always resolved.
     */
    startLogin() {
        if (this.mode === 'login' && this.state) {
            this.updateLoginPanel();

            return Promise.resolve();
        }

        this.setMode('login');
        this.setState(null);

        return this.refresh();
    }

    /**
     * @param {BrandingState|null} state
     */
    startCrm(state) {
        this.setMode('crm');
        this.setState(state);
    }

    /**
     * Get the current state from the server. On an error the page stays as it is.
     *
     * @return {Promise<void>}
     */
    refresh() {
        return new Promise(resolve => {
            Espo.Ajax.getRequest('McBranding/state', null, {timeout: REQUEST_TIMEOUT})
                .then(state => this.setState(state))
                .catch(xhr => {
                    // No error message for the user.
                    if (xhr && typeof xhr === 'object') {
                        xhr.errorIsHandled = true;
                    }

                    console.warn('Branding: could not load the state.', xhr?.status ?? xhr);
                })
                .then(() => resolve());
        });
    }

    /**
     * @private
     */
    setMode(mode) {
        if (this.mode === mode) {
            return;
        }

        this.mode = mode;
        this.stopSnow();
    }

    /**
     * @private
     */
    setState(state) {
        this.state = state;

        this.updateBackground();
        this.updateSnow();
        this.updateLogos();

        if (this.mode === 'login') {
            this.updateLoginPanel();
        }
    }

    /**
     * @private
     */
    updateLoginPanel() {
        this.updateLogos();
        this.updateLinks();
        this.snow?.placeCard();
    }

    /**
     * @private
     */
    updateLogos() {
        const id = this.state?.logoId;
        const src = id ? getPictureUrl(id) : null;

        for (const img of document.querySelectorAll(LOGO_SELECTOR)) {
            const shown = img.dataset.brandingLogo ?? null;

            if (shown === src) {
                continue;
            }

            if (shown === null) {
                img.dataset.brandingOriginal = img.getAttribute('src');
            }

            if (src === null) {
                this.restoreLogo(img);

                continue;
            }

            img.dataset.brandingLogo = src;
            img.onerror = () => this.showOriginalLogo(img);
            img.src = src;
        }
    }

    /**
     * @private
     */
    restoreLogo(img) {
        this.showOriginalLogo(img);

        delete img.dataset.brandingLogo;
        delete img.dataset.brandingOriginal;
    }

    /**
     * @private
     */
    showOriginalLogo(img) {
        img.onerror = null;
        img.src = img.dataset.brandingOriginal;
    }

    /**
     * @private
     */
    updateLinks() {
        const body = document.querySelector('#login .panel-body');
        const items = this.state?.links ?? [];
        const shown = body?.querySelector('.branding-links');

        if (!body || shown?.brandingItems === items) {
            return;
        }

        shown?.remove();

        if (!items.length) {
            return;
        }

        const list = document.createElement('ul');

        list.className = 'branding-links';
        list.brandingItems = items;
        list.append(...items.map(item => createLinkItem(item)));

        body.append(list);
    }

    /**
     * @private
     */
    updateBackground() {
        const id = this.mode === 'login' ? this.state?.backgroundId : null;

        document.documentElement.classList.toggle('branding-has-background', !!id);

        if (!id) {
            this.background?.remove();
            this.background = null;

            return;
        }

        if (!this.background) {
            this.background = document.createElement('div');
            this.background.className = 'branding-background';
            // Not to the body: core clears it.
            document.documentElement.append(this.background);
        }

        this.background.style.backgroundImage = `url("${getPictureUrl(id)}")`;
    }

    /**
     * @private
     */
    updateSnow() {
        const isOn = !!this.mode && !!this.state?.snow && !this.reducedMotion.matches;
        const picture = !!this.background;

        if (this.snow && (!isOn || this.snow.picture !== picture)) {
            this.stopSnow();
        }

        if (isOn && !this.snow) {
            this.snow = new Snow({drift: this.mode === 'login', picture});
        }

        document.documentElement.classList.toggle('branding-has-snow', isOn && this.mode === 'login');
    }

    /**
     * @private
     */
    stopSnow() {
        this.snow?.destroy();
        this.snow = null;
    }
}

/**
 * @param {string} id
 * @return {string}
 */
function getPictureUrl(id) {
    return `?entryPoint=brandingPicture&id=${encodeURIComponent(id)}`;
}

/**
 * @param {{text: string, url: string|null}} item
 * @return {HTMLLIElement}
 */
function createLinkItem({text, url}) {
    const li = document.createElement('li');

    if (!url || !isAllowedUrl(url)) {
        li.textContent = text;

        return li;
    }

    const a = document.createElement('a');

    a.href = url;
    a.textContent = text;

    if (!url.toLowerCase().startsWith('mailto:')) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
    }

    li.append(a);

    return li;
}

export default new Scene();
