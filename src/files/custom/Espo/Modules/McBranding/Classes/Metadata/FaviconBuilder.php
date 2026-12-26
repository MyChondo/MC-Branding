<?php

namespace Espo\Modules\McBranding\Classes\Metadata;

use Espo\Core\Utils\Config;
use Espo\Core\Utils\Config\ConfigFileManager;
use Espo\Core\Utils\Metadata\AdditionalBuilder;
use Espo\Modules\McBranding\Classes\Settings;
use stdClass;

/**
 * Sets the core metadata parameters app > client > favicon, faviconAlternate when an icon is uploaded.
 * Without an icon the metadata stay as they are. The settings page clears the cache when the icon changes.
 */
class FaviconBuilder implements AdditionalBuilder
{
    /** Dependency injection is not available in metadata builders. */
    public function build(stdClass $data): void
    {
        $config = new Config(new ConfigFileManager());

        $id = (new Settings($config))->getFaviconId();

        if ($id === null) {
            return;
        }

        $url = '?entryPoint=brandingPicture&id=' . $id;
        $name = $config->get(Settings::FIELD_FAVICON . 'Name');

        // The core takes the icon type from the end of the path.
        if (is_string($name) && str_ends_with(strtolower($name), '.svg')) {
            $url .= '&f=.svg';
        }

        $data->app ??= (object) [];
        $data->app->client ??= (object) [];
        $data->app->client->favicon = $url;
        $data->app->client->faviconAlternate = $url;
    }
}
