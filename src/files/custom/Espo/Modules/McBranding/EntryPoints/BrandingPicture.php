<?php

namespace Espo\Modules\McBranding\EntryPoints;

use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\EntryPoint\EntryPoint;
use Espo\Core\EntryPoint\Traits\NoAuth;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\NotFoundSilent;
use Espo\Core\FileStorage\Manager as FileStorageManager;
use Espo\Modules\McBranding\Classes\Pictures;
use Espo\Modules\McBranding\Classes\Settings;

/**
 * Serves the favicon, the login background and the holiday logos without authentication.
 * Only pictures that are set in Branding now are served; any other attachment is "not found".
 *
 * URL: ?entryPoint=brandingPicture&id={attachmentId}
 */
class BrandingPicture implements EntryPoint
{
    use NoAuth;

    private const string TYPE_SVG = 'image/svg+xml';

    public function __construct(
        private Settings $settings,
        private Pictures $pictures,
        private FileStorageManager $fileStorageManager,
    ) {}

    /**
     * @throws BadRequest
     * @throws NotFoundSilent
     */
    public function run(Request $request, Response $response): void
    {
        $id = $request->getQueryParam('id') ?? throw new BadRequest("No id.");

        $field = $this->settings->getPictureMap()[$id] ?? throw new NotFoundSilent("Not a Branding picture.");

        $attachment = $this->pictures->find($id, $field);

        if (!$attachment || !$this->fileStorageManager->exists($attachment)) {
            throw new NotFoundSilent("Picture not found.");
        }

        // An SVG opened as a page could run scripts. As a picture it cannot.
        $asFile = $attachment->getType() === self::TYPE_SVG &&
            in_array($request->getHeader('Sec-Fetch-Dest'), ['document', 'iframe', 'embed', 'object']);

        $stream = $this->fileStorageManager->getStream($attachment);

        $response
            ->setHeader('Content-Type', (string) $attachment->getType())
            ->setHeader('Content-Length', (string) ($stream->getSize() ?? $this->fileStorageManager->getSize($attachment)))
            ->setHeader('Content-Disposition', $asFile ? 'attachment' : 'inline')
            ->setHeader(
                'Content-Security-Policy',
                "default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; sandbox"
            )
            ->setHeader('X-Content-Type-Options', 'nosniff')
            ->setHeader('Cache-Control', 'private, max-age=864000, immutable')
            ->setBody($stream);
    }
}
