<?php

namespace Espo\Modules\McBranding\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Modules\McBranding\Classes\StateProvider;

/**
 * GET /api/v1/McBranding/state
 *
 * No authentication: the login page needs it. See StateProvider for what is public.
 */
class GetState implements Action
{
    public function __construct(private StateProvider $stateProvider) {}

    public function process(Request $request): Response
    {
        return ResponseComposer::json($this->stateProvider->get());
    }
}
