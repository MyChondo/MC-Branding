"""API and security test on a running EspoCRM with the extension installed.

Who can read and change Branding, what values are accepted, what files are served.
Run: ESPO_URL=http://127.0.0.1:8080 ESPO_USER=admin ESPO_PASS=... python3 api.py
Exit code 1: a check failed.
"""

import base64
import json
import os
import struct
import sys
import urllib.error
import urllib.request
import zlib

BASE = os.environ.get('ESPO_URL', 'http://127.0.0.1:8080')
ADMIN = os.environ.get('ESPO_USER', 'admin') + ':' + os.environ.get('ESPO_PASS', '')
REGULAR = 'branding-regular:Test-12345'
API = '/api/v1/'

opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
failed = 0


def request(method, path, body=None, auth=ADMIN, headers=None):
    all_headers = {'Content-Type': 'application/json', **(headers or {})}

    if auth:
        all_headers['Espo-Authorization'] = base64.b64encode(auth.encode()).decode()

    data = None if body is None else json.dumps(body).encode()

    try:
        with opener.open(urllib.request.Request(BASE + path, data, all_headers, method=method)) as response:
            return response.status, response.read(), response.headers
    except urllib.error.HTTPError as error:
        return error.code, error.read(), error.headers


def request_json(*args, **kwargs):
    code, data, _ = request(*args, **kwargs)

    try:
        return code, json.loads(data)
    except ValueError:
        return code, {}


def check(ok, message, details=''):
    global failed

    print(('PASS ' if ok else 'FAIL ') + message + ('' if ok else f': {str(details)[:300]}'))

    if not ok:
        failed += 1


def png(size=8):
    def chunk(name, data):
        return struct.pack('>I', len(data)) + name + data + struct.pack('>I', zlib.crc32(name + data))

    rows = b''.join(b'\0' + b'\x40\x80\xc0' * size for _ in range(size))

    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) +
            chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b''))


SVG = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><script>alert(1)</script></svg>'


def upload(field, data, name='picture.png', mime='image/png', related='Settings', **kwargs):
    code, result = request_json('POST', API + 'Attachment', {
        'name': name, 'type': mime, 'role': 'Attachment', 'relatedType': related, 'field': field, 'size': len(data),
        'file': f'data:{mime};base64,' + base64.b64encode(data).decode(),
    }, **kwargs)

    return code, result.get('id') if isinstance(result, dict) else None


def save(data, **kwargs):
    return request('PUT', API + 'Settings/1', data, **kwargs)[0]


def picture(picture_id, **headers):
    return request('GET', f'/?entryPoint=brandingPicture&id={picture_id}', auth=None, headers=headers)


def holiday(**data):
    return {'name': 'Test', 'start': '01-01', 'end': '12-31', 'logoId': None, 'logoName': None, **data}


# 1. Who can read and change the settings

request('POST', API + 'User', {
    'userName': 'branding-regular', 'lastName': 'Regular', 'type': 'regular', 'isActive': True,
    'password': 'Test-12345', 'passwordConfirm': 'Test-12345',
})
api_user = request_json('POST', API + 'User', {
    'userName': 'branding-api', 'lastName': 'Api', 'type': 'api', 'isActive': True, 'authMethod': 'ApiKey',
})[1]

STATE = {'snow', 'logoId', 'backgroundId', 'links'}

for who, access in {
    'visitor': {'auth': None},
    'regular user': {'auth': REGULAR},
    'API user': {'auth': None, 'headers': {'X-Api-Key': api_user.get('apiKey', '')}},
}.items():
    code, data = request_json('GET', API + 'Settings', **access)
    check(code == 200 and not [name for name in data if name.startswith('branding')],
          f'{who}: no Branding parameters in Settings', (code, [name for name in data if name.startswith('branding')]))
    check(save({'brandingSnow': False}, **access) in (401, 403), f'{who}: cannot change the settings')

    code, picture_id = upload('brandingFavicon', png(), **access)
    check(code >= 400 and not picture_id, f'{who}: cannot upload a picture', code)

    code, data = request_json('GET', API + 'McBranding/state', **access)
    check(code == 200 and set(data) == STATE, f'{who}: the state has only public data', (code, data))

check(request('POST', API + 'McBranding/state', {})[0] in (404, 405), 'the state is read-only')

data = request_json('GET', API + 'App/user', auth=REGULAR)[1]
check(not [name for name in data['settings'] if name.startswith('branding')], 'regular user: no parameters in the user data')

# 2. Links

for url in ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' https://a.com', 'https://a.com\n', 'http://a.com',
            'data:text/html,x', 'https://', '//a.com', 'https://user@a.com', 'mailto:', 'ftp://a.com',
            'https://a.com/' + 'x' * 2000, 5, ['https://a.com']]:
    check(save({'brandingLoginLinks': [{'text': 'x', 'url': url}]}) == 400, f'address refused: {str(url)[:40]!r}')

for url in ['https://a.com', 'https://приклад.укр/шлях', 'mailto:a@b.com', None]:
    check(save({'brandingLoginLinks': [{'text': 'x', 'url': url}]}) == 200, f'address accepted: {url}')

for value in [[{'text': '', 'url': None}], [{'text': 'x', 'url': None, 'html': '<b>'}], ['x'], 'x',
              [{'text': 'x', 'url': None}] * 21]:
    check(save({'brandingLoginLinks': value}) == 400, f'links refused: {str(value)[:50]}')

# 3. Holidays

for data in [{'start': '02-30'}, {'end': None}, {'name': ''}, {'logoId': 'nope'}, {'logoId': 5}, {'other': 1}]:
    check(save({'brandingHolidays': [holiday(**data)]}) == 400, f'holiday refused: {data}')

check(save({'brandingHolidays': [holiday(start='02-29')]}) == 200, 'holiday accepted: 29 February')

# 4. Uploads

for name, data, mime in [('x.html', b'<script>', 'text/html'), ('x.png', b'<html><script>', 'image/png'),
                         ('x.php', b'<?php echo 1;', 'image/png')]:
    check(upload('brandingFavicon', data, name, mime)[0] >= 400, f'upload refused: {name} {mime}')

check(upload('brandingFavicon', png() + b'\0' * 1100000)[0] >= 400, 'upload refused: an icon over 1 MB')

# 5. Only the pictures in use are served

icon = upload('brandingFavicon', png())[1]
background = upload('brandingLoginBackground', png())[1]
logo = upload('brandingHolidayLogo', SVG, 'logo.svg', 'image/svg+xml')[1]
company_logo = upload('companyLogo', png())[1]
note_file = upload('attachments', png(), related='Note')[1]

check(all([icon, background, logo, company_logo, note_file]), 'the pictures are uploaded')

for picture_id, name in [(note_file, 'a file of a record'), (company_logo, 'the company logo'), (background, 'the background')]:
    check(save({'brandingFaviconId': picture_id}) == 400, f'the icon cannot be {name}')

check(save({'brandingHolidays': [holiday(logoId=note_file)]}) == 400, 'the holiday logo cannot be a file of a record')

for picture_id in [icon, background, logo, company_logo, note_file, 'nope', '..%2F..%2Fdata%2Fconfig.php']:
    check(picture(picture_id)[0] == 404, f'not in use, not served: {picture_id}')

check(save({
    'brandingFaviconId': icon, 'brandingFaviconName': 'icon.png',
    'brandingLoginBackgroundId': background, 'brandingLoginBackgroundName': 'background.png',
    'brandingHolidays': [holiday(logoId=logo, logoName='logo.svg')],
}) == 200, 'the pictures are saved')

for picture_id, mime in [(icon, 'image/png'), (background, 'image/png'), (logo, 'image/svg+xml')]:
    code, _, headers = picture(picture_id)
    check(code == 200 and headers['Content-Type'] == mime and headers['X-Content-Type-Options'] == 'nosniff' and
          'sandbox' in headers['Content-Security-Policy'], f'in use, served: {mime}', (code, headers))

check(picture(logo, **{'Sec-Fetch-Dest': 'document'})[2]['Content-Disposition'] == 'attachment',
      'an SVG opened as a page is a download')
check(picture(note_file)[0] == 404, 'a file of a record is not served')

data = request_json('GET', API + 'McBranding/state', auth=None)[1]
check((data.get('logoId'), data.get('backgroundId')) == (logo, background), 'the state has the pictures', data)

check(save({'brandingSnow': False}) == 200 and
      request_json('GET', API + 'McBranding/state', auth=None)[1].get('snow') is False, 'the snow can be turned off')

# 6. The icon: PNG, SVG, the default one


def icon_links():
    check(request('POST', API + 'Admin/clearCache', {})[0] == 200, 'the cache is cleared')

    return [line.strip() for line in request('GET', '/', auth=None)[1].decode().splitlines()
            if 'rel="icon"' in line or 'rel="alternate icon"' in line]


links = icon_links()
check(links and all(f'id={icon}"' in link for link in links), 'the page has the PNG icon', links)

svg_icon = upload('brandingFavicon', SVG, 'icon.SVG', 'image/svg+xml')[1]
check(save({'brandingFaviconId': svg_icon, 'brandingFaviconName': 'icon.SVG'}) == 200, 'an SVG icon is saved')
links = icon_links()
check(any(svg_icon in link and 'image/svg+xml' in link for link in links), 'the page has the SVG icon', links)

# 7. A portal keeps its look

portal = request_json('POST', API + 'Portal', {'name': 'Branding test', 'isActive': True})[1]['id']
code, data = request_json('GET', f'{API}portal-access/{portal}/McBranding/state', auth=None)
check((code, data) == (200, {'snow': False, 'logoId': None, 'backgroundId': None, 'links': []}), 'portal: no Branding', (code, data))
code, data = request_json('GET', f'{API}portal-access/{portal}/Settings', auth=None)
check(code == 200 and data and not [name for name in data if name.startswith('branding')], 'portal: no parameters', code)

# Back to the defaults for the next tests. The pictures stay as unused files.
check(save({
    'brandingFaviconId': None, 'brandingFaviconName': None,
    'brandingLoginBackgroundId': None, 'brandingLoginBackgroundName': None,
    'brandingLoginLinks': [], 'brandingSnow': True,
    'brandingHolidays': [holiday(name='Winter holidays', start='12-20', end='01-10')],
}) == 200, 'the settings are cleared')

links = icon_links()
check(links and not any('brandingPicture' in link for link in links), 'the page has the default icon again', links)

print(f'{failed} check(s) failed.' if failed else 'All checks passed.')
sys.exit(1 if failed else 0)
