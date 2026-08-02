import {
  app,
  HttpRequest,
  HttpResponseInit,
  InvocationContext,
} from '@azure/functions';
import { authorizeOwner } from '../lib/authorization';
import { getBinaryFile } from '../lib/github-client';

async function getPhoto(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  const authorizationFailure = authorizeOwner(request);
  if (authorizationFailure) {
    return authorizationFailure;
  }

  const filename = request.params.filename;

  if (!filename || !/^[a-z0-9-]+\.webp$/.test(filename)) {
    return {
      status: 400,
      jsonBody: {
        error: 'invalid_filename',
        message: 'Invalid photo filename.',
        statusCode: 400,
      },
    };
  }

  try {
    const result = await getBinaryFile(`photos/${filename}`);

    if (!result) {
      return {
        status: 404,
        jsonBody: {
          error: 'not_found',
          message: `Photo '${filename}' not found.`,
          statusCode: 404,
        },
      };
    }

    return {
      status: 200,
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'private, no-cache',
      },
      body: result.content,
    };
  } catch (error) {
    context.error('Failed to get photo:', error);
    return {
      status: 502,
      jsonBody: {
        error: 'github_api_error',
        message: 'Unable to fetch photo from GitHub.',
        statusCode: 502,
      },
    };
  }
}

app.http('getPhoto', {
  methods: ['GET'],
  authLevel: 'anonymous', // Auth handled by SWA
  route: 'photos/{filename}',
  handler: getPhoto,
});
