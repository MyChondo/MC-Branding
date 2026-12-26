<?php

namespace Espo\Modules\McBranding\Classes\Validators;

use Espo\Core\FieldValidation\Validator;
use Espo\Core\FieldValidation\Validator\Data;
use Espo\Core\FieldValidation\Validator\Failure;
use Espo\Modules\McBranding\Classes\Pictures;
use Espo\ORM\Entity;

/**
 * The favicon and the background must be pictures uploaded through the same field.
 *
 * @implements Validator<Entity>
 */
class Picture implements Validator
{
    public function __construct(private Pictures $pictures) {}

    public function validate(Entity $entity, string $field, Data $data): ?Failure
    {
        $id = $data->get($field . 'Id');

        if ($id === null || is_string($id) && $this->pictures->find($id, $field)) {
            return null;
        }

        return Failure::create();
    }
}
