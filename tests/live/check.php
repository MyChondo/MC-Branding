<?php
/**
 * Live check of Branding on a real EspoCRM installation.
 *
 * Usage, from the EspoCRM root folder:
 *   php /path/to/check.php before       # before the first install: saves the state of EspoCRM
 *   php /path/to/check.php installed    # after the install: the defaults
 *   php /path/to/check.php keep         # before an upgrade: saves the settings
 *   php /path/to/check.php upgraded     # after the upgrade: the settings are the same
 *   php /path/to/check.php cleanup      # runs the cleanup of unused pictures
 *   php /path/to/check.php uninstalled  # after the uninstall: nothing is left
 * Exit code 1 means a check failed.
 */

include 'bootstrap.php';

use Espo\Core\Application;
use Espo\Core\InjectableFactory;
use Espo\Core\Utils\Config;
use Espo\Core\Utils\Metadata;
use Espo\Entities\Attachment;
use Espo\Modules\McBranding\Classes\Cleanup\UnusedPictures;
use Espo\ORM\EntityManager;

const PICTURE_FIELDS = ['brandingFavicon', 'brandingLoginBackground', 'brandingHolidayLogo'];

/** Parameters that EspoCRM itself changes. */
const CORE_PARAMS = ['cacheTimestamp', 'microtime', 'appTimestamp', 'maintenanceMode', 'latestExtensionVersions'];

$phase = $argv[1] ?? '';
$stateFile = sys_get_temp_dir() . '/branding-check-' . md5((string) getcwd()) . '.json';

$app = new Application();
$app->setupSystemUser();
$container = $app->getContainer();

$config = $container->getByClass(Config::class);
$metadata = $container->getByClass(Metadata::class);
$entityManager = $container->getByClass(EntityManager::class);

$failed = 0;

$check = function (bool $ok, string $message, mixed $details = null) use (&$failed): void {
    echo ($ok ? 'PASS ' : 'FAIL ') . $message . ($ok || $details === null ? '' : ': ' . json_encode($details)) . PHP_EOL;

    if (!$ok) {
        $failed++;
    }
};

$getParams = fn () => array_diff_key(
    (include 'data/config.php') + (include 'data/config-internal.php'),
    array_flip(CORE_PARAMS)
);

$getFiles = function (): array {
    $list = [];

    foreach (['application', 'client', 'custom', 'html', 'public'] as $dir) {
        if (!is_dir($dir)) {
            continue;
        }

        $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS));

        foreach ($files as $file) {
            $list[] = $file->getPathname();
        }
    }

    sort($list);

    return $list;
};

$getSettings = fn () => array_filter(
    $getParams(),
    fn (string $name) => str_starts_with($name, 'branding'),
    ARRAY_FILTER_USE_KEY
);

$countPictures = fn () => (int) $entityManager
    ->getPDO()
    ->query("SELECT COUNT(*) FROM attachment WHERE field IN ('" . implode("', '", PICTURE_FIELDS) . "')")
    ->fetchColumn();

/** Uploaded pictures and their thumbnails on the disk. */
$getPictureFiles = function () use ($entityManager): array {
    $ids = $entityManager
        ->getPDO()
        ->query("SELECT id FROM attachment WHERE field IN ('" . implode("', '", PICTURE_FIELDS) . "')")
        ->fetchAll(PDO::FETCH_COLUMN);

    return array_merge(...array_map(
        fn (string $id) => [...glob("data/upload/$id*"), ...glob("data/upload/thumbs/$id*")],
        $ids
    ));
};

$save = fn (array $data) => file_put_contents($stateFile . $phase, serialize($data));
$load = fn (string $phase) => unserialize((string) file_get_contents($stateFile . $phase));

switch ($phase) {
    case 'before':
        $save(['params' => array_keys($getParams()), 'files' => $getFiles()]);

        break;

    case 'installed':
        $check($metadata->get('app.client.scriptList') !== null, 'metadata are loaded');
        $check($config->get('brandingSnow') === true, 'snow is on');
        $check($config->get('brandingLoginLinks') === [], 'no links');

        $holidays = $config->get('brandingHolidays');

        $check(
            count($holidays) === 1 &&
            [$holidays[0]->start, $holidays[0]->end, $holidays[0]->logoId] === ['12-20', '01-10', null],
            'one holiday: 20 December - 10 January, no picture',
            $holidays
        );
        $check(
            $metadata->get('entityDefs.Settings.fields.brandingFavicon.type') === 'image',
            'the settings have the icon field'
        );

        break;

    case 'keep':
        $check($config->get('brandingSnow') === false, 'snow was turned off, so a reset to the default is visible');

        $save(['settings' => $getSettings(), 'pictures' => $countPictures(), 'files' => $getPictureFiles()]);

        break;

    case 'upgraded':
        $old = $load('keep');

        $check($old['settings'] == $getSettings(), 'the settings are kept', $getSettings());
        $check($old['pictures'] > 0 && $old['pictures'] === $countPictures(), 'the pictures are kept', $countPictures());

        break;

    case 'cleanup':
        $ids = fn () => array_map(
            fn (Attachment $it) => $it->getId(),
            iterator_to_array(
                $entityManager->getRDBRepositoryByClass(Attachment::class)->where(['field' => PICTURE_FIELDS])->find(),
                false
            )
        );

        $used = array_values(array_filter([
            $config->get('brandingFaviconId'),
            $config->get('brandingLoginBackgroundId'),
            ...array_map(fn ($it) => $it->logoId, $config->get('brandingHolidays')),
        ]));

        $cleanup = $container->getByClass(InjectableFactory::class)->create(UnusedPictures::class);

        $before = $ids();
        $cleanup->process();
        $check($ids() === $before, 'new uploads are kept');

        $entityManager->getPDO()->exec("UPDATE attachment SET created_at = '2026-01-01 00:00:00'");
        $cleanup->process();
        $after = $ids();

        sort($used);
        sort($after);

        $check(count($before) > count($used), 'there were unused pictures', $before);
        $check($after === $used, 'only the pictures in use are left', [$after, $used]);

        break;

    case 'uninstalled':
        $old = $load('before');

        $params = array_values(array_diff(array_keys($getParams()), $old['params']));
        $files = array_values(array_diff($getFiles(), $old['files']));
        $lost = array_values(array_diff($old['files'], $getFiles()));

        $check(preg_grep('/branding/i', $params) === [], 'no parameters are left', $params);
        $check($files === [], 'no files are left', $files);
        $check($lost === [], 'no core files are lost', $lost);
        $check($countPictures() === 0, 'no pictures are left', $countPictures());

        $pictures = $load('keep')['files'];
        $check(
            count($pictures) > 0 && array_filter($pictures, 'file_exists') === [],
            'no uploaded files and thumbnails are left',
            $pictures
        );
        $check(!str_contains((string) json_encode($metadata->getAll()), 'randing'), 'no metadata are left');

        break;

    default:
        $check(false, "unknown phase '$phase'");
}

echo $failed ? "$failed check(s) failed." . PHP_EOL : "OK: $phase" . PHP_EOL;

exit($failed ? 1 : 0);
