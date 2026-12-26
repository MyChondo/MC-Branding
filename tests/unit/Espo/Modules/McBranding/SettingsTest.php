<?php

namespace tests\unit\Espo\Modules\McBranding;

use Espo\Core\Utils\Config;
use Espo\Modules\McBranding\Classes\Settings;
use PHPUnit\Framework\TestCase;

/**
 * The config file can be edited by hand. Wrong values must not break the login page.
 */
class SettingsTest extends TestCase
{
    public function testWrongValuesAreIgnored(): void
    {
        $settings = $this->createSettings([
            'brandingFaviconId' => '../../config',
            'brandingLoginBackgroundId' => ['x'],
            'brandingLoginLinks' => [
                'text',
                null,
                ['url' => 'https://example.com'],
                ['text' => ''],
                ['text' => 5],
                ['text' => 'Bad address', 'url' => 'javascript:alert(1)'],
                (object) ['text' => 'Good', 'url' => 'https://example.com'],
            ],
            'brandingHolidays' => [
                ['start' => '02-30', 'end' => '03-01', 'logoId' => 'a'],
                ['start' => '01-01', 'logoId' => 'b'],
                ['start' => '01-01', 'end' => '01-02', 'logoId' => '<b>'],
            ],
        ]);

        $this->assertNull($settings->getFaviconId());
        $this->assertNull($settings->getBackgroundId());
        $this->assertSame([
            ['text' => 'Bad address', 'url' => null],
            ['text' => 'Good', 'url' => 'https://example.com'],
        ], $settings->getLinks());
        $this->assertSame([['start' => '01-01', 'end' => '01-02', 'logoId' => null]], $settings->getHolidays());
        $this->assertSame(['a', 'b'], array_keys($settings->getPictureMap()));
    }

    public function testListsOfAWrongType(): void
    {
        $settings = $this->createSettings(['brandingLoginLinks' => 'x', 'brandingHolidays' => 5]);

        $this->assertSame([], $settings->getLinks());
        $this->assertSame([], $settings->getHolidays());
    }

    public function testPictureMap(): void
    {
        $settings = $this->createSettings([
            'brandingFaviconId' => 'icon',
            'brandingLoginBackgroundId' => 'background',
            'brandingHolidays' => [
                ['start' => '01-01', 'end' => '01-02', 'logoId' => 'logo'],
                ['start' => '05-01', 'end' => '05-02', 'logoId' => null],
            ],
        ]);

        $this->assertSame([
            'logo' => 'brandingHolidayLogo',
            'background' => 'brandingLoginBackground',
            'icon' => 'brandingFavicon',
        ], $settings->getPictureMap());
    }

    private function createSettings(array $params): Settings
    {
        $config = $this->createStub(Config::class);
        $config->method('get')->willReturnCallback(fn (string $name) => $params[$name] ?? null);

        return new Settings($config);
    }
}
