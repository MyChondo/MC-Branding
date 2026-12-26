<?php

use Espo\Core\Container;
use Espo\Core\InjectableFactory;
use Espo\Core\Utils\Config;
use Espo\Core\Utils\Config\ConfigWriter;

/**
 * Sets the default parameters. It runs on an upgrade too, so parameters that exist stay.
 */
class AfterInstall
{
    private const array HOLIDAY_NAMES = [
        'uk_UA' => 'Зимові свята',
        'pl_PL' => 'Święta zimowe',
    ];

    public function run(Container $container): void
    {
        $config = $container->getByClass(Config::class);

        $configWriter = $container
            ->getByClass(InjectableFactory::class)
            ->create(ConfigWriter::class);

        $defaults = [
            'brandingSnow' => true,
            'brandingLoginLinks' => [],
            'brandingHolidays' => [
                (object) [
                    'name' => self::HOLIDAY_NAMES[$config->get('language')] ?? 'Winter holidays',
                    'start' => '12-20',
                    'end' => '01-10',
                    'logoId' => null,
                    'logoName' => null,
                ],
            ],
        ];

        foreach ($defaults as $param => $value) {
            if (!$config->has($param)) {
                $configWriter->set($param, $value);
            }
        }

        $configWriter->save();
    }
}
