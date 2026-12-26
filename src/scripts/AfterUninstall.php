<?php

use Espo\Core\Container;
use Espo\Core\InjectableFactory;
use Espo\Core\Utils\Config\ConfigWriter;
use Espo\Core\Utils\Log;
use Espo\Entities\Attachment;
use Espo\ORM\EntityManager;

/**
 * Removes the pictures and the parameters. EspoCRM does not run this script on an upgrade.
 */
class AfterUninstall
{
    private const array PICTURE_FIELDS = [
        'brandingFavicon',
        'brandingLoginBackground',
        'brandingHolidayLogo',
    ];

    private const array CONFIG_PARAMS = [
        'brandingFaviconId',
        'brandingFaviconName',
        'brandingLoginBackgroundId',
        'brandingLoginBackgroundName',
        'brandingLoginLinks',
        'brandingSnow',
        'brandingHolidays',
    ];

    public function run(Container $container): void
    {
        $configWriter = $container
            ->getByClass(InjectableFactory::class)
            ->create(ConfigWriter::class);

        foreach (self::CONFIG_PARAMS as $param) {
            $configWriter->remove($param);
        }

        $configWriter->save();

        $this->removePictures($container);
    }

    private function removePictures(Container $container): void
    {
        $entityManager = $container->getByClass(EntityManager::class);

        $where = [
            'relatedType' => 'Settings',
            'field' => self::PICTURE_FIELDS,
        ];

        $attachments = $entityManager
            ->getRDBRepositoryByClass(Attachment::class)
            ->where($where)
            ->find();

        foreach ($attachments as $attachment) {
            try {
                // Removes the file and its thumbnails too.
                $entityManager->removeEntity($attachment);
            } catch (Throwable $e) {
                // One lost file must not break the uninstall.
                $container->getByClass(Log::class)->error(
                    "Branding: could not remove the file of the picture {$attachment->getId()}. " . $e->getMessage(),
                    ['exception' => $e]
                );
            }
        }

        // EspoCRM keeps removed records for a while.
        $delete = $entityManager
            ->getQueryBuilder()
            ->delete()
            ->from(Attachment::ENTITY_TYPE)
            ->where($where)
            ->build();

        $entityManager->getQueryExecutor()->execute($delete);
    }
}
