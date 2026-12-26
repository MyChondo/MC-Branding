<?php

namespace Espo\Modules\McBranding\Classes\Validators;

use Espo\Core\FieldValidation\Validator;
use Espo\Core\FieldValidation\Validator\Data;
use Espo\Core\FieldValidation\Validator\Failure;
use Espo\Modules\McBranding\Classes\Calendar;
use Espo\Modules\McBranding\Classes\Pictures;
use Espo\Modules\McBranding\Classes\Settings;
use Espo\ORM\Entity;
use stdClass;

/**
 * Holidays: {name, start, end, logoId, logoName}. The picture is optional.
 *
 * @implements Validator<Entity>
 */
class Holidays implements Validator
{
    private const int MAX_COUNT = 50;
    private const int MAX_NAME_LENGTH = 100;
    private const array KEYS = ['name', 'start', 'end', 'logoId', 'logoName'];

    public function __construct(private Pictures $pictures) {}

    public function validate(Entity $entity, string $field, Data $data): ?Failure
    {
        $list = $data->get($field) ?? [];

        if (!is_array($list) || count($list) > self::MAX_COUNT) {
            return Failure::create();
        }

        foreach ($list as $item) {
            if (!$item instanceof stdClass || !$this->isValid($item)) {
                return Failure::create();
            }
        }

        return null;
    }

    private function isValid(stdClass $item): bool
    {
        $name = $item->name ?? null;
        $logoId = $item->logoId ?? null;
        $logoName = $item->logoName ?? null;

        return array_diff(array_keys(get_object_vars($item)), self::KEYS) === [] &&
            is_string($name) &&
            trim($name) !== '' &&
            mb_strlen($name) <= self::MAX_NAME_LENGTH &&
            Calendar::isDay($item->start ?? null) &&
            Calendar::isDay($item->end ?? null) &&
            ($logoName === null || is_string($logoName) && mb_strlen($logoName) <= 255) &&
            ($logoId === null || is_string($logoId) && $this->pictures->find($logoId, Settings::FIELD_HOLIDAY_LOGO));
    }
}
