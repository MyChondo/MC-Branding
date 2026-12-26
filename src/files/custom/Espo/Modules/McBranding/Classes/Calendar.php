<?php

namespace Espo\Modules\McBranding\Classes;

/**
 * Yearly periods. A day is a "MM-DD" string, so days compare as strings.
 */
class Calendar
{
    private const string WINTER_START = '12-01';
    /** 29 February is included in leap years. */
    private const string WINTER_END = '02-29';

    /**
     * Is a day inside a period, both ends included? A period can cross the new year.
     */
    public static function isInPeriod(string $day, string $start, string $end): bool
    {
        if ($start <= $end) {
            return $start <= $day && $day <= $end;
        }

        return $day >= $start || $day <= $end;
    }

    public static function isWinter(string $day): bool
    {
        return self::isInPeriod($day, self::WINTER_START, self::WINTER_END);
    }

    /**
     * Is a value a "MM-DD" day that exists in a leap year?
     */
    public static function isDay(mixed $value): bool
    {
        return is_string($value) &&
            preg_match('/^(\d\d)-(\d\d)\z/', $value, $match) === 1 &&
            checkdate((int) $match[1], (int) $match[2], 2024);
    }
}
