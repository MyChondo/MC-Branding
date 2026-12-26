<?php

namespace tests\unit\Espo\Modules\McBranding;

use DateTimeImmutable;
use Espo\Core\ApplicationState;
use Espo\Core\Utils\Config;
use Espo\Core\Utils\Config\ApplicationConfig;
use Espo\Modules\McBranding\Classes\Settings;
use Espo\Modules\McBranding\Classes\StateProvider;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class StateProviderTest extends TestCase
{
    private const array CONFIG = [
        'brandingSnow' => true,
        'brandingLoginBackgroundId' => 'background',
        'brandingLoginLinks' => [
            ['text' => 'Help', 'url' => 'https://example.com'],
            ['text' => 'Text', 'url' => null],
        ],
        'brandingHolidays' => [
            ['name' => 'No picture', 'start' => '12-01', 'end' => '12-31', 'logoId' => null],
            ['name' => 'New Year', 'start' => '12-31', 'end' => '01-01', 'logoId' => 'newyear'],
            ['name' => 'Winter', 'start' => '12-20', 'end' => '01-10', 'logoId' => 'winter'],
            ['name' => 'Spring', 'start' => '03-01', 'end' => '03-10', 'logoId' => 'spring'],
        ],
    ];

    #[DataProvider('dates')]
    public function testDates(string $time, string $timeZone, bool $snow, ?string $logoId): void
    {
        $state = $this->createProvider(self::CONFIG, $timeZone)->get(new DateTimeImmutable($time));

        $this->assertSame($snow, $state->snow);
        $this->assertSame($logoId, $state->logoId);
    }

    public static function dates(): iterable
    {
        yield 'autumn' => ['2026-11-30T12:00:00Z', 'UTC', false, null];
        yield 'snow starts' => ['2026-12-01T00:00:00Z', 'UTC', true, null];
        yield 'holiday starts' => ['2026-12-20T00:00:00Z', 'UTC', true, 'winter'];
        yield 'the first holiday wins' => ['2026-12-31T12:00:00Z', 'UTC', true, 'newyear'];
        yield 'next year' => ['2027-01-01T12:00:00Z', 'UTC', true, 'newyear'];
        yield 'any year' => ['2040-01-02T12:00:00Z', 'UTC', true, 'winter'];
        yield 'holiday ends' => ['2027-01-10T23:59:59Z', 'UTC', true, 'winter'];
        yield 'after the holiday' => ['2027-01-11T00:00:00Z', 'UTC', true, null];
        yield 'leap day' => ['2028-02-29T23:59:59Z', 'UTC', true, null];
        yield 'snow ends' => ['2027-03-01T00:00:00Z', 'UTC', false, 'spring'];
        yield 'time zone: already 1 December in Kyiv' => ['2026-11-30T22:30:00Z', 'Europe/Kyiv', true, null];
        yield 'time zone: still 30 November in New York' => ['2026-12-01T04:30:00Z', 'America/New_York', false, null];
        yield 'wrong time zone is UTC' => ['2026-12-01T00:00:00Z', 'Mars/Base', true, null];
    }

    public function testBackgroundAndLinks(): void
    {
        $state = $this->createProvider(self::CONFIG)->get();

        $this->assertSame('background', $state->backgroundId);
        $this->assertSame([
            ['text' => 'Help', 'url' => 'https://example.com'],
            ['text' => 'Text', 'url' => null],
        ], $state->links);
    }

    public function testStateHasNoOtherData(): void
    {
        $this->assertSame(
            ['snow', 'logoId', 'backgroundId', 'links'],
            array_keys(get_object_vars($this->createProvider(self::CONFIG)->get()))
        );
    }

    public function testSnowIsOff(): void
    {
        $state = $this->createProvider(['brandingSnow' => false] + self::CONFIG)
            ->get(new DateTimeImmutable('2027-01-05T12:00:00Z'));

        $this->assertFalse($state->snow);
        $this->assertSame('winter', $state->logoId);
    }

    public function testNothingIsSet(): void
    {
        $this->assertEquals(
            (object) ['snow' => false, 'logoId' => null, 'backgroundId' => null, 'links' => []],
            $this->createProvider([])->get(new DateTimeImmutable('2027-01-05T12:00:00Z'))
        );
    }

    public function testPortalHasNoBranding(): void
    {
        $this->assertEquals(
            (object) ['snow' => false, 'logoId' => null, 'backgroundId' => null, 'links' => []],
            $this->createProvider(self::CONFIG, isPortal: true)->get(new DateTimeImmutable('2027-01-05T12:00:00Z'))
        );
    }

    private function createProvider(array $params, string $timeZone = 'UTC', bool $isPortal = false): StateProvider
    {
        $config = $this->createStub(Config::class);
        $config->method('get')->willReturnCallback(fn (string $name) => $params[$name] ?? null);

        $applicationConfig = $this->createStub(ApplicationConfig::class);
        $applicationConfig->method('getTimeZone')->willReturn($timeZone);

        $applicationState = $this->createStub(ApplicationState::class);
        $applicationState->method('isPortal')->willReturn($isPortal);

        return new StateProvider(new Settings($config), $applicationConfig, $applicationState);
    }
}
