import type { HttpRequest, HttpResponseInit } from '@azure/functions';

type ClientPrincipal = {
  identityProvider?: string;
  userId?: string;
  userRoles?: string[];
};

function errorResponse(
  status: number,
  error: string,
  message: string,
): HttpResponseInit {
  return {
    status,
    jsonBody: { error, message, statusCode: status },
  };
}

function getClientPrincipal(request: HttpRequest): ClientPrincipal | null {
  const encodedPrincipal = request.headers.get('x-ms-client-principal');
  if (!encodedPrincipal) {
    return null;
  }

  try {
    return JSON.parse(
      Buffer.from(encodedPrincipal, 'base64').toString('utf-8'),
    ) as ClientPrincipal;
  } catch {
    return null;
  }
}

export function authorizeOwner(request: HttpRequest): HttpResponseInit | null {
  const ownerUserId = process.env.OWNER_USER_ID;
  const ownerIdentityProvider = process.env.OWNER_IDENTITY_PROVIDER || 'github';

  if (!ownerUserId) {
    return errorResponse(
      503,
      'authorization_not_configured',
      'Owner authorization is not configured.',
    );
  }

  const principal = getClientPrincipal(request);
  if (!principal) {
    return errorResponse(401, 'unauthorized', 'Authentication is required.');
  }

  const roles = principal.userRoles || [];
  const isOwner =
    principal.userId === ownerUserId &&
    principal.identityProvider === ownerIdentityProvider &&
    roles.includes('authenticated') &&
    roles.includes('owner');

  if (!isOwner) {
    return errorResponse(403, 'forbidden', 'Owner access is required.');
  }

  return null;
}
