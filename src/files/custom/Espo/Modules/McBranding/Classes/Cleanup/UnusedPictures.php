<?php

namespace Espo\Modules\McBranding\Classes\Cleanup;

use DateTimeImmutable;
use DateTimeZone;
use Espo\Core\Cleanup\Cleanup;
use Espo\Core\Utils\DateTime as DateTimeUtil;
use Espo\Entities\Attachment;
use Espo\Entities\Settings as SettingsEntity;
use Espo\Modules\McBranding\Classes\Settings;
use Espo\ORM\EntityManager;

/**
 * Removes Branding pictures that were replaced, or uploaded and not saved.
 * The core cleanup skips attachments of the settings. Runs in the core "Clean-up" job.
 */
class UnusedPictures implements Cleanup
{
    /** Time to finish editing the settings. */
    private const string PERIOD = '-2 days';

    public function __construct(
        private Settings $settings,
        private EntityManager $entityManager,
    ) {}

    public function process(): void
    {
        $before = new DateTimeImmutable(self::PERIOD, new DateTimeZone('UTC'));

        $attachments = $this->entityManager
            ->getRDBRepositoryByClass(Attachment::class)
            ->where([
                'relatedType' => SettingsEntity::ENTITY_TYPE,
                'field' => Settings::PICTURE_FIELDS,
                'createdAt<' => $before->format(DateTimeUtil::SYSTEM_DATE_TIME_FORMAT),
            ])
            ->find();

        $used = $this->settings->getPictureMap();

        foreach ($attachments as $attachment) {
            if (!isset($used[$attachment->getId()])) {
                $this->entityManager->removeEntity($attachment);
            }
        }
    }
}
