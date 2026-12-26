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

    /** The browser cannot draw the snow. */
    isSnowBroken = false

    constructor() {
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.reducedMotion.addEventListener('change', () => this.updateSnow());

        // The day changes while a tab stays open.
        window.setInterval(() => this.mode && this.refresh(), REFRESH_INTERVAL);
    }

    /**
     * Called for each new login panel and navbar.
     *
     * @param {'login'|'crm'} mode
     * @return {Promise<void>}
     */
    async start(mode) {
        if (this.mode !== mode) {
            this.mode = mode;
            this.stopSnow();
        }

        if (this.state) {
            this.update();

            return;
        }

        await this.refresh();
    }

    /**
     * Get the current state from the server. On an error the page stays as it is.
     *
     * @return {Promise<void>}
     */
    async refresh() {
        try {
            this.state = await loadState();
        } catch (e) {
            console.warn('Branding: could not load the state.', e?.status ?? e);

            return;
        }

        this.update();
    }

    /**
     * @private
     */
    update() {
        this.updateBackground();
        this.updateLogos();

        if (this.mode === 'login') {
            this.updateLinks();
        }

        this.updateSnow();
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
        const isOn = !!this.mode && !!this.state?.snow && !this.reducedMotion.matches && !this.isSnowBroken;
        const picture = !!this.background;

        if (this.snow && (!isOn || this.snow.picture !== picture)) {
            this.stopSnow();
        }

        if (isOn && !this.snow) {
            try {
                this.snow = new Snow({drift: this.mode === 'login', picture});
            } catch (e) {
                console.warn('Branding: no snow.', e);

                this.isSnowBroken = true;
            }
        }

        document.documentElement.classList.toggle('branding-has-snow', !!this.snow && this.mode === 'login');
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
 * Core shows a message to the user on a timeout and when there is no network. Branding must be silent.
 *
 * @return {Promise<BrandingState>}
 */
function loadState() {
    return new Promise((resolve, reject) => {
        if (!navigator.onLine) {
            reject('offline');

            return;
        }

        const request = Espo.Ajax.getRequest('McBranding/state', null, {timeout: 0});

        const timer = setTimeout(() => {
            request.xhr?.abort();
            reject('timeout');
        }, REQUEST_TIMEOUT);

        request.then(resolve, xhr => {
            if (xhr && typeof xhr === 'object') {
                xhr.errorIsHandled = true;
            }

            reject(xhr);
        }).finally(() => clearTimeout(timer));
    });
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
