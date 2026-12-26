// Browser test on a running EspoCRM with the extension installed.
// It sets up Branding as the admin does, reads the settings back and checks the login page and the CRM.
// Run: ESPO_URL=http://127.0.0.1:8080 ESPO_USER=admin ESPO_PASS=... node browser.mjs <screenshot-dir>
// Snow depends on the date, so the test replaces it in the server's answer. The dates have unit tests.
// Exit code 1: a check failed or the browser reported an error.

import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright');

const base = process.env.ESPO_URL || 'http://127.0.0.1:8080';
const user = process.env.ESPO_USER || 'admin';
const pass = process.env.ESPO_PASS || '';
const outDir = process.argv[2] || 'screenshots';

fs.mkdirSync(outDir, {recursive: true});

let failed = 0;

const check = (ok, message, details = '') => {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${message}${ok || details === '' ? '' : `: ${JSON.stringify(details)}`}`);

    if (!ok) {
        failed++;
    }
};

const browser = await chromium.launch();

async function open(options = {}, state = {}) {
    const context = await browser.newContext({viewport: {width: 1366, height: 820}, ...options});
    const page = await context.newPage();

    page.setDefaultTimeout(15000);

    page.on('pageerror', error => {
        // EspoCRM itself reports a form that is not valid like this, and its messages at the fields too.
        if (!/^invalid$|of null \(reading '(trigger|off)'\)/.test(error.message)) {
            check(false, 'no page errors', error.message);
        }
    });
    page.on('console', message => {
        if (message.type() === 'error' && !page.expectErrors) {
            check(false, 'no console errors', message.text());
        }
    });

    await page.route('**/api/v1/McBranding/state', async route => {
        const response = await route.fetch();

        await route.fulfill({response, json: {...await response.json(), snow: true, ...state}});
    });

    return page;
}

const shot = (page, name) => page.screenshot({path: path.join(outDir, `${name}.png`)});

async function login(page) {
    await page.fill('#field-userName', user);
    await page.fill('#field-password', pass);
    await page.click('#btn-login');
    await page.waitForSelector('#navbar .navbar', {timeout: 15000});
}

async function drawPicture(page, text, width, height, color) {
    const url = await page.evaluate(([text, width, height, color]) => {
        const canvas = Object.assign(document.createElement('canvas'), {width, height});
        const g = canvas.getContext('2d');

        g.fillStyle = color;
        g.fillRect(0, 0, width, height);
        g.fillStyle = '#fff';
        g.font = `${Math.round(height * .6)}px sans-serif`;
        g.fillText(text, height * .2, height * .7);

        return canvas.toDataURL('image/png');
    }, [text, width, height, color]);

    return {name: `${text}.png`, mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1], 'base64')};
}

const isLoaded = (page, selector) => page.waitForFunction(selector => {
    const img = document.querySelector(selector);

    return img?.src.includes('brandingPicture') && img.complete && img.naturalWidth > 0;
}, selector, {timeout: 10000}).then(() => true, () => false);

const canvases = page => page.locator('canvas.branding-snow').count();

// 1. The settings page

const admin = await open();

await admin.goto(`${base}/`);
await login(admin);
await admin.goto(`${base}/#Admin`);
await admin.waitForSelector('a[href="#Admin/branding"]');
check(true, 'Administration has a link to Branding');

await admin.goto(`${base}/#Admin/branding`);
await admin.waitForSelector('.cell[data-name="brandingHolidays"] .branding-item');

const upload = async (selector, file) => {
    const done = admin.waitForResponse(r => r.url().endsWith('/api/v1/Attachment') && r.request().method() === 'POST');

    await admin.locator(`${selector} input.file`).setInputFiles(file);
    check((await done).ok(), `upload ${file.name}`);
    await admin.waitForSelector(`${selector} .attachment-preview, ${selector} .preview`);
};

const save = async () => {
    const done = admin.waitForResponse(r => r.url().includes('/api/v1/Settings') && r.request().method() !== 'GET');

    await admin.click('[data-action="save"]');

    return (await done).ok();
};

const cell = name => `.cell[data-name="${name}"]`;
const links = `${cell('brandingLoginLinks')} .branding-item`;
const holidays = `${cell('brandingHolidays')} .branding-item`;

await upload(cell('brandingFavicon'), await drawPicture(admin, 'F', 64, 64, '#3f73b5'));
await upload(cell('brandingLoginBackground'), await drawPicture(admin, 'Background', 1200, 700, '#33557a'));

for (const [i, [text, url]] of [
    ['Knowledge <b>base</b>', 'https://example.com/kb?a=1&b=2'],
    ['Support', 'mailto:help@example.com'],
    ['Open from 9 to 18', ''],
].entries()) {
    await admin.click(`${cell('brandingLoginLinks')} [data-action="addItem"]`);
    await admin.waitForSelector(`${links}[data-index="${i}"]`);
    await admin.fill(`${links}[data-index="${i}"] [data-key="text"]`, text);
    await admin.fill(`${links}[data-index="${i}"] [data-key="url"]`, url);
}

// The first holiday (the default one) moves to the second place.
await admin.click(`${cell('brandingHolidays')} [data-action="addItem"]`);
await admin.waitForSelector(`${holidays}[data-index="1"]`);
await admin.fill(`${holidays}[data-index="1"] [data-key="name"]`, 'All year');
await admin.selectOption(`${holidays}[data-index="1"] [data-key="endDay"]`, '31');
await admin.selectOption(`${holidays}[data-index="1"] [data-key="endMonth"]`, '2');

check(
    await admin.locator(`${holidays}[data-index="1"] [data-key="endDay"]`).inputValue() === '29',
    'February has 29 days'
);

await admin.selectOption(`${holidays}[data-index="1"] [data-key="endMonth"]`, '12');
await admin.selectOption(`${holidays}[data-index="1"] [data-key="endDay"]`, '31');
await upload(`${holidays}[data-index="1"]`, await drawPicture(admin, 'Holiday', 360, 88, '#b0413e'));
await admin.click(`${holidays}[data-index="1"] [data-action="moveItemUp"]`);
await admin.waitForFunction(() =>
    document.querySelector('.cell[data-name="brandingHolidays"] [data-index="0"] [data-key="name"]')?.value === 'All year');
check(await admin.locator(`${holidays}[data-index="0"] img`).count() === 1, 'the logo moves with its holiday');

// Wrong addresses stay on the page and are not sent.
let sent = false;
// Core does not show every message when they follow quickly.
let hasMessage = false;

const watch = request => {
    sent ||= request.url().includes('/api/v1/Settings') && request.method() !== 'GET';
};

admin.on('request', watch);

// eslint-disable-next-line no-script-url
for (const url of ['javascript:alert(1)', 'http://example.com', 'data:text/html,x', '//example.com', 'mailto:', 'https://']) {
    await admin.fill(`${links}[data-index="0"] [data-key="url"]`, url);
    await admin.click('[data-action="save"]');
    hasMessage ||= await admin.waitForSelector('.popover', {timeout: 1000}).then(() => true, () => false);
    await admin.waitForTimeout(200);
    check(!sent, `the address "${url}" is refused`);
    await admin.locator(`${links}[data-index="0"] [data-key="url"]`).click();
}

check(hasMessage, 'a wrong address shows a message');

admin.off('request', watch);

await admin.fill(`${links}[data-index="0"] [data-key="url"]`, 'https://example.com/kb?a=1&b=2');
await admin.uncheck(`${cell('brandingSnow')} input[type="checkbox"]`);

const cleared = admin.waitForResponse(r => r.url().includes('/Admin/clearCache'));

check(await save(), 'the settings are saved');
check((await cleared).ok(), 'a new icon clears the cache');

check(await isLoaded(admin, '#navbar img.logo'), 'the navbar shows the holiday logo right after the save');
await shot(admin, 'settings');

// Read back after a reload.
await admin.reload();
await admin.waitForSelector(`${links}[data-index="2"]`);

const values = await admin.evaluate(() => ({
    links: [...document.querySelectorAll('.cell[data-name="brandingLoginLinks"] [data-key]')].map(e => e.value),
    holidays: [...document.querySelectorAll('.cell[data-name="brandingHolidays"] [data-key]')].map(e => e.value),
    snow: document.querySelector('.cell[data-name="brandingSnow"] input').checked,
    pictures: document.querySelectorAll('.record img').length,
    icons: [...document.querySelectorAll('link[rel~="icon"]')].map(e => e.getAttribute('href')),
}));

check(JSON.stringify(values.links) === JSON.stringify([
    'Knowledge <b>base</b>', 'https://example.com/kb?a=1&b=2',
    'Support', 'mailto:help@example.com',
    'Open from 9 to 18', '',
]), 'the links are read back', values.links);
check(values.holidays.slice(0, 5).join() === 'All year,1,1,31,12', 'the holiday is read back', values.holidays);
check(values.holidays.slice(6).join() === '20,12,10,1', 'the default holiday is kept', values.holidays);
check(values.snow === false, 'the snow is turned off');
check(values.pictures >= 3, 'the pictures are read back', values.pictures);
check(
    values.icons.length === 2 && values.icons.every(href => href.includes('entryPoint=brandingPicture')),
    'the page has the new icon',
    values.icons
);
check(await isLoaded(admin, '#navbar img.logo'), 'the navbar shows the holiday logo');

// 2. The CRM: the snow is behind the page and does not take clicks

await admin.goto(`${base}/#Account/create`);
await admin.waitForSelector('.record input[data-name="name"]');
check(await canvases(admin) === 1, 'the CRM has one snow canvas');
await admin.locator('.record input[data-name="name"]').click();
await admin.keyboard.type('Snow test', {delay: 20});
check(await admin.locator('.record input[data-name="name"]').inputValue() === 'Snow test', 'typing works with snow');
check(await admin.evaluate(() => {
    const canvas = document.querySelector('canvas.branding-snow');
    const style = getComputedStyle(canvas);

    return style.pointerEvents === 'none' && Number(style.zIndex) < 0;
}), 'the snow is behind the page');
await shot(admin, 'crm');

// 3. Logout and the login page, without a page reload

await admin.locator('#nav-menu-dropdown').click();
await admin.click('[data-name="logout"]');
await admin.waitForSelector('#login');

async function checkLoginPage(page, name) {
    await page.waitForSelector('#login .branding-links a');
    check(await isLoaded(page, '#login img.logo'), `${name}: the holiday logo`);
    check(await page.locator('#login').isVisible(), `${name}: the login form`);
    check(await canvases(page) === 2, `${name}: the snow and the drift`, await canvases(page));
    check(await page.evaluate(() =>
        getComputedStyle(document.querySelector('.branding-background')).backgroundImage.includes('brandingPicture')
    ), `${name}: the background`);

    const items = await page.evaluate(() => [...document.querySelectorAll('.branding-links li')].map(li => {
        const a = li.querySelector('a');

        return [li.textContent, a?.getAttribute('href') ?? null, a?.target ?? null, a?.rel ?? null, li.querySelectorAll('b').length];
    }));

    check(JSON.stringify(items) === JSON.stringify([
        ['Knowledge <b>base</b>', 'https://example.com/kb?a=1&b=2', '_blank', 'noopener noreferrer', 0],
        ['Support', 'mailto:help@example.com', '', '', 0],
        ['Open from 9 to 18', null, null, null, 0],
    ]), `${name}: the links`, items);

    check(await page.locator('body > footer').innerText().then(text => text.includes('EspoCRM')), `${name}: the footer`);
    check(await page.evaluate(() =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth
    ), `${name}: no horizontal scroll`);
}

await checkLoginPage(admin, 'after logout');
await login(admin);
await admin.waitForFunction(() => document.querySelectorAll('canvas.branding-snow').length === 1);
check(
    await admin.locator('.branding-background').count() === 0 && await isLoaded(admin, '#navbar img.logo'),
    'the CRM after the second login'
);
await admin.context().close();

// 4. The login page of a visitor

for (const [name, options] of Object.entries({
    'login': {},
    'login-dark': {colorScheme: 'dark'},
    'login-phone': {viewport: {width: 390, height: 780}, hasTouch: true, isMobile: true},
})) {
    const page = await open(options);

    await page.goto(`${base}/`);
    await page.waitForSelector('#login');
    await checkLoginPage(page, name);
    await page.waitForTimeout(1200);
    await shot(page, name);

    // Make a snowball: press on the drift and drag it. The field keeps the focus.
    await page.locator('#field-userName').click();
    await page.keyboard.type('someone');

    const box = await page.locator('#login').boundingBox();

    await page.mouse.move(box.x + box.width * .8, box.y - 8);
    await page.mouse.down();

    for (let i = 0; i < 25; i++) {
        await page.mouse.move(box.x + box.width * (.8 - i * .02), box.y - 8);
        await page.waitForTimeout(16);
    }

    await page.mouse.up();
    check(await page.evaluate(() => document.activeElement?.id) === 'field-userName', `${name}: a snowball keeps the focus`);
    check(await page.locator('#field-userName').inputValue() === 'someone', `${name}: typing works with snow`);
    await shot(page, `${name}-snowball`);

    // After the snowball the page works as usual.
    await page.locator('#field-password').click();
    await page.keyboard.type('secret');
    check(await page.locator('#field-password').inputValue() === 'secret', `${name}: a click on a field after a snowball`);

    // A press on a field near the drift is not for the snow: the text gets selected.
    const field = await page.locator('#field-userName').boundingBox();

    await page.mouse.move(field.x + 12, field.y + field.height / 2);
    await page.mouse.down();
    await page.mouse.move(field.x + field.width - 5, field.y + field.height / 2, {steps: 5});
    await page.mouse.up();
    check(await page.evaluate(() => {
        const input = document.activeElement;

        return input.id === 'field-userName' && input.selectionEnd - input.selectionStart > 3;
    }), `${name}: a drag selects the text in a field`);

    await page.context().route('https://example.com/**', route => route.fulfill({body: 'ok'}));

    const [popup] = await Promise.all([
        page.waitForEvent('popup'),
        page.locator('.branding-links a').first().click(),
    ]);

    check(popup.url().startsWith('https://example.com/kb'), `${name}: a click on a link`, popup.url());
    await popup.close();

    if (options.hasTouch) {
        await checkTouch(page, box, name);
    }

    await page.fill('#field-userName', '');
    await login(page);
    check(true, `${name}: the login`);
    await page.context().close();
}

/**
 * A finger on the drift rolls a snowball. A finger anywhere else scrolls the page as usual.
 */
async function checkTouch(page, box, name) {
    const client = await page.context().newCDPSession(page);

    const drag = async (x, y) => {
        await page.evaluate(() => {
            window.touches = [];
            window.touchTest?.abort();
            window.touchTest = new AbortController();
            window.addEventListener('touchmove', e => window.touches.push(e.defaultPrevented), {signal: window.touchTest.signal});
        });
        await client.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]});

        for (let i = 1; i <= 10; i++) {
            await client.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: x - i * 6, y}]});
        }

        await client.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});

        return page.evaluate(() => window.touches);
    };

    // Not on the drift that the mouse has changed.
    const onSnow = await drag(box.x + box.width * .3, box.y - 6);
    const onPage = await drag(box.x + box.width * .8, box.y + box.height + 60);

    check(onSnow.length > 0 && onSnow.every(it => it), `${name}: a finger on the drift does not scroll`, onSnow);
    check(onPage.length > 0 && !onPage.some(it => it), `${name}: a finger on the page scrolls`, onPage);

    await page.touchscreen.tap(box.x + 60, (await page.locator('#field-userName').boundingBox()).y + 15);
    check(await page.evaluate(() => document.activeElement?.id) === 'field-userName', `${name}: a tap on a field`);
}

// No pictures: the normal logo and the theme background. The same with a picture that is lost.

for (const [name, state] of Object.entries({
    'no-pictures': {logoId: null, backgroundId: null},
    'lost-pictures': {logoId: 'lost', backgroundId: null},
})) {
    const page = await open({}, state);

    page.expectErrors = true;
    await page.goto(`${base}/`);
    await page.waitForSelector('#login .branding-links');

    const hasNormalLogo = selector => page.waitForFunction(selector => {
        const img = document.querySelector(selector);

        return img?.complete && img.naturalWidth > 0 && !img.src.includes('brandingPicture') &&
            getComputedStyle(img).visibility === 'visible';
    }, selector, {timeout: 5000}).then(() => true, () => false);

    check(await hasNormalLogo('#login img.logo'), `${name}: the normal logo on the login page`);
    check(await page.evaluate(() =>
        !document.querySelector('.branding-background') &&
        !document.documentElement.classList.contains('branding-has-background') &&
        getComputedStyle(document.body).backgroundImage === 'none'
    ), `${name}: the theme background`);
    check(await page.evaluate(() => {
        for (let e = document.querySelector('#field-userName'); e; e = e.parentElement) {
            const style = getComputedStyle(e);

            if (style.opacity !== '1' || style.visibility !== 'visible') {
                return false;
            }
        }

        return true;
    }), `${name}: the login form is visible`);
    await shot(page, `login-${name}`);
    await login(page);
    check(await hasNormalLogo('#navbar img.logo'), `${name}: the normal logo in the CRM`);
    await page.context().close();
}

// 5. No snow: turned off or summer; no animation on the device; the server does not answer

const summer = await open({}, {snow: false});

await summer.goto(`${base}/`);
await summer.waitForSelector('#login .branding-links');
check(await canvases(summer) === 0, 'no snow when the server says so');
await summer.context().close();

const calm = await open({reducedMotion: 'reduce'});

await calm.goto(`${base}/`);
await calm.waitForSelector('#login .branding-links');
check(await canvases(calm) === 0, 'no snow when animation is turned off on the device');
await calm.context().close();

const offline = await open();

offline.expectErrors = true;
await offline.unroute('**/api/v1/McBranding/state');
await offline.route('**/api/v1/McBranding/state', route => route.abort());
await offline.goto(`${base}/`);
await offline.waitForSelector('#login');
await login(offline);
check(await offline.locator('html.branding-is-loading').count() === 0, 'the login works when the state does not load');
await offline.context().close();

// 6. Branding is broken: the login page and the CRM work without it

const checkCrm = async (page, name) => {
    await login(page);
    await page.goto(`${base}/#Account`);
    await page.waitForSelector('.list-container');
    // The logo can wait for Branding, but not longer than 1.5 s.
    check(await page.waitForFunction(() => {
        const logo = document.querySelector('#navbar img.logo');

        return logo?.complete && getComputedStyle(logo).visibility === 'visible';
    }, null, {timeout: 3000}).then(() => true, () => false), `${name}: the CRM opens`);
};

const blocked = await open();

blocked.expectErrors = true;
await blocked.route('**/lib/module-mc-branding.js*', route => route.abort());
await blocked.goto(`${base}/`);
await blocked.waitForSelector('#login');
await blocked.waitForTimeout(1700);
check(await blocked.locator('#login img.logo').evaluate(e => getComputedStyle(e).visibility === 'visible'),
    'no script: the system logo');
await checkCrm(blocked, 'no script');
await blocked.context().close();

for (const [name, isBroken] of Object.entries({
    'no canvas': () => true,
    'one canvas': canvas => canvas.classList.contains('branding-snow-front'),
})) {
    const page = await open();

    await page.addInitScript(`{
        const getContext = HTMLCanvasElement.prototype.getContext;
        const isBroken = ${isBroken};

        HTMLCanvasElement.prototype.getContext = function (...args) {
            return isBroken(this) ? null : getContext.apply(this, args);
        };
    }`);
    await page.goto(`${base}/`);
    await page.waitForSelector('#login .branding-links');
    check(await isLoaded(page, '#login img.logo') && await canvases(page) === 0, `${name}: the login page without snow`);
    await checkCrm(page, name);
    await page.context().close();
}

const slow = await open();

await slow.clock.install();
await slow.unroute('**/api/v1/McBranding/state');
await slow.route('**/api/v1/McBranding/state', () => {});
await slow.goto(`${base}/`);
await slow.waitForSelector('#login');
await slow.clock.runFor(20000);
check(
    await slow.locator('#login img.logo').evaluate(e => getComputedStyle(e).visibility === 'visible') &&
    await slow.locator('#notification').count() === 0,
    'no answer from the server: the system logo and no message'
);
await slow.context().close();

await browser.close();

console.log(failed ? `${failed} check(s) failed.` : 'All checks passed.');
process.exit(failed ? 1 : 0);
