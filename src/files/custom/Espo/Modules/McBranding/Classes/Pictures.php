<?php

namespace Espo\Modules\McBranding\Classes;

use Espo\Entities\Attachment;
use Espo\Entities\Settings as SettingsEntity;
use Espo\ORM\EntityManager;

/**
 * Pictures uploaded in Administration > Branding.
 */
class Pictures
{
    private const array TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml', 'image/avif'];

    /** Every browser shows these as a tab icon. */
    private const array FAVICON_TYPES = ['image/png', 'image/svg+xml'];

    public function __construct(private EntityManager $entityManager) {}

    /**
     * Find a picture that was uploaded through a given field and has an allowed type.
     */
    public function find(string $id, string $field): ?Attachment
    {
        $attachment = $this->entityManager->getRDBRepositoryByClass(Attachment::class)->getById($id);

        if (
            !$attachment ||
            $attachment->getRelatedType() !== SettingsEntity::ENTITY_TYPE ||
            $attachment->getTargetField() !== $field ||
            $attachment->isBeingUploaded()
        ) {
            return null;
        }

        $types = $field === Settings::FIELD_FAVICON ? self::FAVICON_TYPES : self::TYPES;

        return in_array($attachment->getType(), $types, true) ? $attachment : null;
    }
}
