<?php

namespace Espo\Modules\McBranding\Classes;

use DateTimeImmutable;
use DateTimeZone;
use Espo\Core\ApplicationState;
use Espo\Core\Utils\Config\ApplicationConfig;
use Exception;
use stdClass;

/**
 * What the client shows today. The state is public: the login page reads it before login.
 * It holds only what everyone can see on the page. The list of holidays is not in it.
 */
class StateProvider
{
    public function __construct(
        private Settings $settings,
        private ApplicationConfig $applicationConfig,
        private ApplicationState $applicationState,
    ) {}

    /**
     * @return stdClass&object{
     *     snow: bool,
     *     logoId: ?string,
     *     backgroundId: ?string,
     *     links: array{text: string, url: ?string}[],
     * }
     */
    public function get(?DateTimeImmutable $now = null): stdClass
    {
        // Portals keep their own look.
        if ($this->applicationState->isPortal()) {
            return (object) ['snow' => false, 'logoId' => null, 'backgroundId' => null, 'links' => []];
        }

        $day = ($now ?? new DateTimeImmutable())
            ->setTimezone($this->getTimeZone())
            ->format('m-d');

        return (object) [
            'snow' => $this->settings->isSnowEnabled() && Calendar::isWinter($day),
            'logoId' => $this->getLogoId($day),
            'backgroundId' => $this->settings->getBackgroundId(),
            'links' => $this->settings->getLinks(),
        ];
    }

    /**
     * The first holiday in the list wins. A holiday without a picture changes nothing.
     */
    private function getLogoId(string $day): ?string
    {
        foreach ($this->settings->getHolidays() as $holiday) {
            if (
                $holiday['logoId'] !== null &&
                Calendar::isInPeriod($day, $holiday['start'], $holiday['end'])
            ) {
                return $holiday['logoId'];
            }
        }

        return null;
    }

    private function getTimeZone(): DateTimeZone
    {
        try {
            return new DateTimeZone($this->applicationConfig->getTimeZone());
        } catch (Exception) {
            return new DateTimeZone('UTC');
        }
    }
}
