/**
 * Addresses allowed on the login page: https and mailto only.
 * The same rules are on the server (Classes/LinkUrl.php).
 */
const HTTPS = /^https:\/\/[^\s/?#@\\<>"]+([/?#][^\s\\<>"]*)?$/iu;
const MAILTO = /^mailto:[^\s?@\\<>"]+@[^\s?@\\<>"]+(\?[^\s\\<>"]*)?$/iu;

/**
 * @param {string} url
 * @return {boolean}
 */
export default function isAllowedUrl(url) {
    return HTTPS.test(url) || MAILTO.test(url);
}
