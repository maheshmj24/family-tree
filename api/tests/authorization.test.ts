import type { HttpRequest } from '@azure/functions';
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { authorizeOwner } from '../src/lib/authorization';

const OWNER_USER_ID = 'owner-user-id';

function createRequest(principal?: Record<string, unknown>): HttpRequest {
  const headers = new Headers();
  if (principal) {
    headers.set(
      'x-ms-client-principal',
      Buffer.from(JSON.stringify(principal)).toString('base64'),
    );
  }

  return { headers } as HttpRequest;
}

afterEach(() => {
  delete process.env.OWNER_USER_ID;
  delete process.env.OWNER_IDENTITY_PROVIDER;
});

test('fails closed when owner authorization is not configured', () => {
  const response = authorizeOwner(createRequest());

  assert.equal(response?.status, 503);
});

test('rejects a missing client principal', () => {
  process.env.OWNER_USER_ID = OWNER_USER_ID;

  const response = authorizeOwner(createRequest());

  assert.equal(response?.status, 401);
});

test('rejects an authenticated non-owner', () => {
  process.env.OWNER_USER_ID = OWNER_USER_ID;

  const response = authorizeOwner(
    createRequest({
      identityProvider: 'github',
      userId: 'another-user-id',
      userRoles: ['authenticated', 'owner'],
    }),
  );

  assert.equal(response?.status, 403);
});

test('rejects the owner identity without the invited owner role', () => {
  process.env.OWNER_USER_ID = OWNER_USER_ID;

  const response = authorizeOwner(
    createRequest({
      identityProvider: 'github',
      userId: OWNER_USER_ID,
      userRoles: ['authenticated'],
    }),
  );

  assert.equal(response?.status, 403);
});

test('allows the configured owner identity with the owner role', () => {
  process.env.OWNER_USER_ID = OWNER_USER_ID;

  const response = authorizeOwner(
    createRequest({
      identityProvider: 'github',
      userId: OWNER_USER_ID,
      userRoles: ['authenticated', 'owner'],
    }),
  );

  assert.equal(response, null);
});
