import {
  app,
  HttpRequest,
  HttpResponseInit,
  InvocationContext,
} from '@azure/functions';
import { authorizeOwner } from '../lib/authorization';
import { deleteFile } from '../lib/github-client';

async function deletePhoto(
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
    await deleteFile(
      `photos/${filename}`,
      `Delete photo: ${filename} via Family Tree App`,
    );

    return {
      status: 200,
      jsonBody: { success: true, filename },
    };
  } catch (error) {
    context.error('Failed to delete photo:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';

    if (message.includes('not found') || message.includes('404')) {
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
      status: 502,
      jsonBody: {
        error: 'github_api_error',
        message: 'Failed to delete photo from GitHub.',
        statusCode: 502,
      },
    };
  }
}

app.http('deletePhoto', {
  methods: ['DELETE'],
  authLevel: 'anonymous', // Auth handled by SWA
  route: 'photos/{filename}',
  handler: deletePhoto,
});
