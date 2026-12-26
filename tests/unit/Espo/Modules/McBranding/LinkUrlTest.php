<?php

namespace tests\unit\Espo\Modules\McBranding;

use Espo\Modules\McBranding\Classes\LinkUrl;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class LinkUrlTest extends TestCase
{
    #[DataProvider('allowed')]
    public function testAllowed(string $url): void
    {
        $this->assertTrue(LinkUrl::isAllowed($url));
    }

    public static function allowed(): iterable
    {
        yield ['https://example.com'];
        yield ['HTTPS://example.com/'];
        yield ['https://example.com:8443/a/b?c=1&d=2#e'];
        yield ['https://приклад.укр/довідка'];
        yield ['https://example.com/@user'];
        yield ['mailto:help@example.com'];
        yield ['mailto:help@example.com?subject=Hi%20there'];
    }

    #[DataProvider('refused')]
    public function testRefused(mixed $url): void
    {
        $this->assertFalse(LinkUrl::isAllowed($url));
    }

    public static function refused(): iterable
    {
        yield ['http://example.com'];
        yield ['javascript:alert(1)'];
        yield ['JavaScript:alert(1)'];
        yield ["java\nscript:alert(1)"];
        yield ['data:text/html,x'];
        yield ['vbscript:x'];
        yield ['//example.com'];
        yield ['/path'];
        yield ['https:'];
        yield ['https://'];
        yield ['https:///example.com'];
        yield ['https://user@example.com'];
        yield ['https://example.com\\@evil.com'];
        yield [' https://example.com'];
        yield ["https://example.com\n"];
        yield ['https://exa mple.com'];
        yield ['https://example.com/"onclick="x'];
        yield ['https://example.com/<b>'];
        yield ['mailto:'];
        yield ['mailto:help'];
        yield ["mailto:a@example.com\r\nBcc: b@example.com"];
        yield ['https://example.com/' . str_repeat('x', LinkUrl::MAX_LENGTH)];
        yield [''];
        yield [null];
        yield [5];
        yield [['https://example.com']];
    }
}
