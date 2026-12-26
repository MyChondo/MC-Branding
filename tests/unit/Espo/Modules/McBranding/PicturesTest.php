<?php

namespace tests\unit\Espo\Modules\McBranding;

use Espo\Entities\Attachment;
use Espo\Modules\McBranding\Classes\Pictures;
use Espo\Modules\McBranding\Classes\Settings;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\RDBRepository;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PicturesTest extends TestCase
{
    #[DataProvider('attachments')]
    public function testFind(
        bool $expected,
        string $type,
        string $field = Settings::FIELD_HOLIDAY_LOGO,
        string $savedField = Settings::FIELD_HOLIDAY_LOGO,
        ?string $relatedType = 'Settings',
        bool $isBeingUploaded = false,
    ): void {

        $attachment = $this->createStub(Attachment::class);
        $attachment->method('getType')->willReturn($type);
        $attachment->method('getTargetField')->willReturn($savedField);
        $attachment->method('getRelatedType')->willReturn($relatedType);
        $attachment->method('isBeingUploaded')->willReturn($isBeingUploaded);

        $this->assertSame($expected ? $attachment : null, $this->createPictures($attachment)->find('id', $field));
    }

    public static function attachments(): iterable
    {
        $logo = Settings::FIELD_HOLIDAY_LOGO;
        $icon = Settings::FIELD_FAVICON;

        yield 'png' => [true, 'image/png'];
        yield 'svg' => [true, 'image/svg+xml'];
        yield 'html' => [false, 'text/html'];
        yield 'pdf' => [false, 'application/pdf'];
        yield 'another field' => [false, 'image/png', $logo, 'companyLogo'];
        yield 'a file of a record' => [false, 'image/png', $logo, $logo, 'Document'];
        yield 'no related type' => [false, 'image/png', $logo, $logo, null];
        yield 'not uploaded yet' => [false, 'image/png', $logo, $logo, 'Settings', true];
        yield 'icon: png' => [true, 'image/png', $icon, $icon];
        yield 'icon: svg' => [true, 'image/svg+xml', $icon, $icon];
        yield 'icon: gif' => [false, 'image/gif', $icon, $icon];
    }

    public function testNotFound(): void
    {
        $this->assertNull($this->createPictures(null)->find('id', Settings::FIELD_HOLIDAY_LOGO));
    }

    private function createPictures(?Attachment $attachment): Pictures
    {
        $repository = $this->createStub(RDBRepository::class);
        $repository->method('getById')->willReturn($attachment);

        $entityManager = $this->createStub(EntityManager::class);
        $entityManager->method('getRDBRepositoryByClass')->willReturn($repository);

        return new Pictures($entityManager);
    }
}
