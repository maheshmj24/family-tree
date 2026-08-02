import {
  app,
  HttpRequest,
  HttpResponseInit,
  InvocationContext,
} from '@azure/functions';
import { authorizeOwner } from '../lib/authorization';
import { putBinaryFile } from '../lib/github-client';

const MAX_PHOTO_SIZE = 50 * 1024; // 50KB

async function uploadPhoto(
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
        message: 'Filename must match pattern: [a-z0-9-]+.webp',
        statusCode: 400,
      },
    };
  }

  const contentType = request.headers.get('content-type');
  if (contentType !== 'image/webp') {
    return {
      status: 400,
      jsonBody: {
        error: 'invalid_content_type',
        message: 'Only image/webp photos are accepted.',
        statusCode: 400,
      },
    };
  }

  try {
    const buffer = Buffer.from(await request.arrayBuffer());

    if (buffer.length > MAX_PHOTO_SIZE) {
      return {
        status: 413,
        jsonBody: {
          error: 'file_too_large',
          message:
            'Photo exceeds 50KB limit. Please optimize before uploading.',
          statusCode: 413,
        },
      };
    }

    const result = await putBinaryFile(
      `photos/${filename}`,
      buffer,
      `Add/Update photo: ${filename} via Family Tree App`,
    );

    return {
      status: 200,
      jsonBody: {
        success: true,
        filename,
        meta: { sha: result.sha, size: buffer.length },
      },
    };
  } catch (error) {
    context.error('Failed to upload photo:', error);
    return {
      status: 502,
      jsonBody: {
        error: 'github_api_error',
        message: 'Failed to upload photo to GitHub.',
        statusCode: 502,
      },
    };
  }
}

app.http('uploadPhoto', {
  methods: ['PUT'],
  authLevel: 'anonymous', // Auth handled by SWA
  route: 'photos/{filename}',
  handler: uploadPhoto,
});
