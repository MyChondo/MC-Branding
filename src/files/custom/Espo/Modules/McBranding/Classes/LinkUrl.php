<?php

namespace Espo\Modules\McBranding\Classes;

/**
 * Addresses allowed on the login page: https and mailto only.
 * The same rules are in the client (src/helpers/link-url.js).
 */
class LinkUrl
{
    public const int MAX_LENGTH = 2000;

    private const string HTTPS = '~^https://[^\s/?#@\\\\<>"]+([/?#][^\s\\\\<>"]*)?\z~iu';
    private const string MAILTO = '~^mailto:[^\s?@\\\\<>"]+@[^\s?@\\\\<>"]+(\?[^\s\\\\<>"]*)?\z~iu';

    public static function isAllowed(mixed $url): bool
    {
        return is_string($url) &&
            strlen($url) <= self::MAX_LENGTH &&
            (preg_match(self::HTTPS, $url) === 1 || preg_match(self::MAILTO, $url) === 1);
    }
}
