<?php

namespace tests\unit\Espo\Modules\McBranding;

use Espo\Core\FieldValidation\Validator;
use Espo\Core\FieldValidation\Validator\Data;
use Espo\Entities\Attachment;
use Espo\Modules\McBranding\Classes\Pictures;
use Espo\Modules\McBranding\Classes\Settings;
use Espo\Modules\McBranding\Classes\Validators\Holidays;
use Espo\Modules\McBranding\Classes\Validators\Links;
use Espo\Modules\McBranding\Classes\Validators\Picture;
use Espo\ORM\Entity;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ValidatorsTest extends TestCase
{
    #[DataProvider('links')]
    public function testLinks(bool $expected, mixed $value): void
    {
        $this->assertSame($expected, $this->isValid(new Links(), 'brandingLoginLinks', ['brandingLoginLinks' => $value]));
    }

    public static function links(): iterable
    {
        $item = fn (mixed ...$data) => (object) $data;

        yield 'null' => [true, null];
        yield 'empty' => [true, []];
        yield 'text and address' => [true, [$item(text: 'Help', url: 'https://example.com')]];
        yield 'only text' => [true, [$item(text: 'Help', url: null)]];
        yield 'the longest text' => [true, [$item(text: str_repeat('ї', 200), url: null)]];
        yield 'too long text' => [false, [$item(text: str_repeat('ї', 201), url: null)]];
        yield 'no text' => [false, [$item(url: 'https://example.com')]];
        yield 'spaces' => [false, [$item(text: ' ', url: null)]];
        yield 'bad address' => [false, [$item(text: 'Help', url: 'javascript:alert(1)')]];
        yield 'empty address' => [false, [$item(text: 'Help', url: '')]];
        yield 'other data' => [false, [$item(text: 'Help', url: null, html: '<b>')]];
        yield 'not a list' => [false, 'text'];
        yield 'not an item' => [false, ['text']];
        yield 'too many' => [false, array_fill(0, 21, $item(text: 'Help', url: null))];
    }

    #[DataProvider('holidays')]
    public function testHolidays(bool $expected, mixed $value): void
    {
        $this->assertSame(
            $expected,
            $this->isValid(new Holidays($this->createPictures()), 'brandingHolidays', ['brandingHolidays' => $value])
        );
    }

    public static function holidays(): iterable
    {
        $item = fn (mixed ...$data) => (object) ($data + [
            'name' => 'Holiday',
            'start' => '12-20',
            'end' => '01-10',
            'logoId' => null,
            'logoName' => null,
        ]);

        yield 'null' => [true, null];
        yield 'no picture' => [true, [$item()]];
        yield 'picture' => [true, [$item(logoId: 'good', logoName: 'logo.png')]];
        yield '29 February' => [true, [$item(start: '02-29')]];
        yield 'another file' => [false, [$item(logoId: 'other')]];
        yield 'bad picture id' => [false, [$item(logoId: 5)]];
        yield 'bad picture name' => [false, [$item(logoName: ['x'])]];
        yield 'no name' => [false, [$item(name: ' ')]];
        yield 'too long name' => [false, [$item(name: str_repeat('ї', 101))]];
        yield 'bad start' => [false, [$item(start: '02-30')]];
        yield 'bad end' => [false, [$item(end: null)]];
        yield 'other data' => [false, [$item(html: '<b>')]];
        yield 'not a list' => [false, (object) []];
        yield 'too many' => [false, array_fill(0, 51, $item())];
    }

    #[DataProvider('pictures')]
    public function testPicture(bool $expected, mixed $id): void
    {
        $this->assertSame(
            $expected,
            $this->isValid(
                new Picture($this->createPictures()),
                Settings::FIELD_HOLIDAY_LOGO,
                [Settings::FIELD_HOLIDAY_LOGO . 'Id' => $id]
            )
        );
    }

    public static function pictures(): iterable
    {
        yield 'no picture' => [true, null];
        yield 'picture' => [true, 'good'];
        yield 'another file' => [false, 'other'];
        yield 'not an id' => [false, ['good']];
        yield 'empty' => [false, ''];
    }

    private function createPictures(): Pictures
    {
        $attachment = $this->createStub(Attachment::class);

        $pictures = $this->createStub(Pictures::class);
        $pictures->method('find')->willReturnCallback(
            fn (string $id, string $field) =>
                $id === 'good' && $field === Settings::FIELD_HOLIDAY_LOGO ? $attachment : null
        );

        return $pictures;
    }

    /**
     * @param Validator<Entity> $validator
     */
    private function isValid(Validator $validator, string $field, array $data): bool
    {
        return $validator->validate($this->createStub(Entity::class), $field, new Data((object) $data)) === null;
    }
}
