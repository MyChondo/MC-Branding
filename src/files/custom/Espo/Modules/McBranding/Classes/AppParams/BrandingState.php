<?php

namespace Espo\Modules\McBranding\Classes\AppParams;

use Espo\Modules\McBranding\Classes\StateProvider;
use Espo\Tools\App\AppParam;
use stdClass;

/**
 * Passes the state with the user data, so the logo and the snow need no request after login.
 */
class BrandingState implements AppParam
{
    public function __construct(private StateProvider $stateProvider) {}

    public function get(): stdClass
    {
        return $this->stateProvider->get();
    }
}
