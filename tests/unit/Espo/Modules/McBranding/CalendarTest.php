<?php

namespace tests\unit\Espo\Modules\McBranding;

use Espo\Modules\McBranding\Classes\Calendar;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class CalendarTest extends TestCase
{
    #[DataProvider('periods')]
    public function testPeriod(string $day, string $start, string $end, bool $expected): void
    {
        $this->assertSame($expected, Calendar::isInPeriod($day, $start, $end));
    }

    public static function periods(): iterable
    {
        yield 'first day' => ['03-08', '03-08', '03-10', true];
        yield 'last day' => ['03-10', '03-08', '03-10', true];
        yield 'before' => ['03-07', '03-08', '03-10', false];
        yield 'after' => ['03-11', '03-08', '03-10', false];
        yield 'one day' => ['08-24', '08-24', '08-24', true];
        yield 'over the new year: first day' => ['12-20', '12-20', '01-10', true];
        yield 'over the new year: 31 December' => ['12-31', '12-20', '01-10', true];
        yield 'over the new year: 1 January' => ['01-01', '12-20', '01-10', true];
        yield 'over the new year: last day' => ['01-10', '12-20', '01-10', true];
        yield 'over the new year: before' => ['12-19', '12-20', '01-10', false];
        yield 'over the new year: after' => ['01-11', '12-20', '01-10', false];
    }

    #[DataProvider('winterDays')]
    public function testWinter(string $day, bool $expected): void
    {
        $this->assertSame($expected, Calendar::isWinter($day));
    }

    public static function winterDays(): iterable
    {
        yield ['11-30', false];
        yield ['12-01', true];
        yield ['12-31', true];
        yield ['01-01', true];
        yield ['02-28', true];
        yield ['02-29', true];
        yield ['03-01', false];
        yield ['07-15', false];
    }

    #[DataProvider('days')]
    public function testIsDay(mixed $value, bool $expected): void
    {
        $this->assertSame($expected, Calendar::isDay($value));
    }

    public static function days(): iterable
    {
        yield ['01-01', true];
        yield ['02-29', true];
        yield ['12-31', true];
        yield ['02-30', false];
        yield ['04-31', false];
        yield ['13-01', false];
        yield ['00-10', false];
        yield ['1-1', false];
        yield ["12-31\n", false];
        yield ['2026-12-31', false];
        yield ['', false];
        yield [null, false];
        yield [1231, false];
    }
}
