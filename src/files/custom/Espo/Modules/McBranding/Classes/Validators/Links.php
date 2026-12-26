<?php

namespace Espo\Modules\McBranding\Classes\Validators;

use Espo\Core\FieldValidation\Validator;
use Espo\Core\FieldValidation\Validator\Data;
use Espo\Core\FieldValidation\Validator\Failure;
use Espo\Modules\McBranding\Classes\LinkUrl;
use Espo\ORM\Entity;
use stdClass;

/**
 * Items of the login page: {text, url}. The address is optional.
 *
 * @implements Validator<Entity>
 */
class Links implements Validator
{
    private const int MAX_COUNT = 20;
    private const int MAX_TEXT_LENGTH = 200;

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
        $text = $item->text ?? null;
        $url = $item->url ?? null;

        return array_diff(array_keys(get_object_vars($item)), ['text', 'url']) === [] &&
            is_string($text) &&
            trim($text) !== '' &&
            mb_strlen($text) <= self::MAX_TEXT_LENGTH &&
            ($url === null || LinkUrl::isAllowed($url));
    }
}
