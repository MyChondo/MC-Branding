<?php

namespace Espo\Modules\McBranding\Classes;

use Espo\Core\Utils\Config;
use stdClass;

/**
 * Reads the Branding parameters. The values are validated on save, but the config
 * file can be edited by hand, so every item is checked again here.
 */
class Settings
{
    public const string FIELD_FAVICON = 'brandingFavicon';
    public const string FIELD_BACKGROUND = 'brandingLoginBackground';
    public const string FIELD_LINKS = 'brandingLoginLinks';
    public const string FIELD_SNOW = 'brandingSnow';
    public const string FIELD_HOLIDAYS = 'brandingHolidays';
    /** Not a parameter. Pictures of holidays are uploaded through this field. */
    public const string FIELD_HOLIDAY_LOGO = 'brandingHolidayLogo';

    /** Fields that have pictures. */
    public const array PICTURE_FIELDS = [
        self::FIELD_FAVICON,
        self::FIELD_BACKGROUND,
        self::FIELD_HOLIDAY_LOGO,
    ];

    public function __construct(private Config $config) {}

    public function getFaviconId(): ?string
    {
        return self::toId($this->config->get(self::FIELD_FAVICON . 'Id'));
    }

    public function getBackgroundId(): ?string
    {
        return self::toId($this->config->get(self::FIELD_BACKGROUND . 'Id'));
    }

    public function isSnowEnabled(): bool
    {
        return (bool) $this->config->get(self::FIELD_SNOW);
    }

    /**
     * @return array{text: string, url: ?string}[]
     */
    public function getLinks(): array
    {
        $list = [];

        foreach ($this->getItems(self::FIELD_LINKS) as $item) {
            $text = $item->text ?? null;
            $url = $item->url ?? null;

            if (!is_string($text) || $text === '') {
                continue;
            }

            $list[] = [
                'text' => $text,
                'url' => is_string($url) && LinkUrl::isAllowed($url) ? $url : null,
            ];
        }

        return $list;
    }

    /**
     * @return array{start: string, end: string, logoId: ?string}[]
     */
    public function getHolidays(): array
    {
        $list = [];

        foreach ($this->getItems(self::FIELD_HOLIDAYS) as $item) {
            $start = $item->start ?? null;
            $end = $item->end ?? null;

            if (
                !is_string($start) || !Calendar::isDay($start) ||
                !is_string($end) || !Calendar::isDay($end)
            ) {
                continue;
            }

            $list[] = [
                'start' => $start,
                'end' => $end,
                'logoId' => self::toId($item->logoId ?? null),
            ];
        }

        return $list;
    }

    /**
     * Pictures in use.
     *
     * @return array<string, string> Attachment ID => field.
     */
    public function getPictureMap(): array
    {
        $map = [];

        // Holidays with wrong dates too: the cleanup must not remove their pictures.
        foreach ($this->getItems(self::FIELD_HOLIDAYS) as $item) {
            if ($id = self::toId($item->logoId ?? null)) {
                $map[$id] = self::FIELD_HOLIDAY_LOGO;
            }
        }

        if ($id = $this->getBackgroundId()) {
            $map[$id] = self::FIELD_BACKGROUND;
        }

        if ($id = $this->getFaviconId()) {
            $map[$id] = self::FIELD_FAVICON;
        }

        return $map;
    }

    /**
     * @return stdClass[]
     */
    private function getItems(string $param): array
    {
        $items = $this->config->get($param);

        if (!is_array($items)) {
            return [];
        }

        $list = [];

        foreach ($items as $item) {
            if (is_array($item) || $item instanceof stdClass) {
                $list[] = (object) $item;
            }
        }

        return $list;
    }

    private static function toId(mixed $value): ?string
    {
        return is_string($value) && preg_match('/^[A-Za-z0-9-]{1,36}\z/', $value) === 1 ? $value : null;
    }
}
