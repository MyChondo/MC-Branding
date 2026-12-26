<?php

namespace tests\unit\Espo\Modules\McBranding;

use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\NotFoundSilent;
use Espo\Core\FileStorage\Manager as FileStorageManager;
use Espo\Core\Utils\Config;
use Espo\Entities\Attachment;
use Espo\Modules\McBranding\Classes\Pictures;
use Espo\Modules\McBranding\Classes\Settings;
use Espo\Modules\McBranding\EntryPoints\BrandingPicture;
use GuzzleHttp\Psr7\Utils;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class BrandingPictureTest extends TestCase
{
    /** @var array<string, string> */
    private array $headers = [];

    #[DataProvider('dispositions')]
    public function testPicture(string $type, ?string $destination, string $disposition): void
    {
        $this->serve('used', $type, $destination);

        $this->assertSame($type, $this->headers['Content-Type']);
        $this->assertSame('4', $this->headers['Content-Length']);
        $this->assertSame($disposition, $this->headers['Content-Disposition']);
        $this->assertSame('nosniff', $this->headers['X-Content-Type-Options']);
        $this->assertStringContainsString("default-src 'none'", $this->headers['Content-Security-Policy']);
        $this->assertStringContainsString('sandbox', $this->headers['Content-Security-Policy']);
    }

    public static function dispositions(): iterable
    {
        yield 'png' => ['image/png', 'document', 'inline'];
        yield 'svg on a page' => ['image/svg+xml', 'image', 'inline'];
        yield 'svg, an old browser' => ['image/svg+xml', null, 'inline'];
        yield 'svg as a page' => ['image/svg+xml', 'document', 'attachment'];
        yield 'svg in a frame' => ['image/svg+xml', 'iframe', 'attachment'];
    }

    public function testNoId(): void
    {
        $this->expectException(BadRequest::class);

        $this->serve(null);
    }

    public function testFileThatIsNotInBranding(): void
    {
        $this->expectException(NotFoundSilent::class);

        $this->serve('other');
    }

    public function testLostFile(): void
    {
        $this->expectException(NotFoundSilent::class);

        $this->serve('used', exists: false);
    }

    private function serve(?string $id, string $type = 'image/png', ?string $destination = null, bool $exists = true): void
    {
        $config = $this->createStub(Config::class);
        $config->method('get')->willReturnCallback(
            fn (string $name) => $name === 'brandingLoginBackgroundId' ? 'used' : null
        );

        $attachment = $this->createStub(Attachment::class);
        $attachment->method('getType')->willReturn($type);

        $pictures = $this->createStub(Pictures::class);
        $pictures->method('find')->willReturn($attachment);

        $storage = $this->createStub(FileStorageManager::class);
        $storage->method('exists')->willReturn($exists);
        $storage->method('getStream')->willReturn(Utils::streamFor('data'));

        $request = $this->createStub(Request::class);
        $request->method('getQueryParam')->willReturn($id);
        $request->method('getHeader')->willReturn($destination);

        $response = $this->createStub(Response::class);
        $response->method('setBody')->willReturnSelf();
        $response->method('setHeader')->willReturnCallback(function (string $name, string $value) use ($response) {
            $this->headers[$name] = $value;

            return $response;
        });

        (new BrandingPicture(new Settings($config), $pictures, $storage))->run($request, $response);
    }
}
