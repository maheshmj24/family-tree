import {
  app,
  HttpRequest,
  HttpResponseInit,
  InvocationContext,
} from '@azure/functions';
import { authorizeOwner } from '../lib/authorization';
import { putFile } from '../lib/github-client';

const MAX_SIZE = 100 * 1024 * 1024; // 100MB GitHub limit

async function saveTree(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  const authorizationFailure = authorizeOwner(request);
  if (authorizationFailure) {
    return authorizationFailure;
  }

  try {
    const body = (await request.json()) as { data: unknown };

    if (!body?.data) {
      return {
        status: 400,
        jsonBody: {
          error: 'invalid_request',
          message: 'Request body must contain a "data" field.',
          statusCode: 400,
        },
      };
    }

    const content = JSON.stringify(body.data, null, 2);

    if (content.length > MAX_SIZE) {
      return {
        status: 413,
        jsonBody: {
          error: 'file_too_large',
          message: "Family tree data exceeds GitHub's 100MB file size limit.",
          statusCode: 413,
        },
      };
    }

    const result = await putFile(
      'family-tree.json',
      content,
      'Update family-tree.json via Family Tree App',
    );

    return {
      status: 200,
      jsonBody: {
        success: true,
        meta: { sha: result.sha, commitUrl: result.commitUrl },
      },
    };
  } catch (error) {
    context.error('Failed to save tree:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';

    if (message.includes('rate limit')) {
      return {
        status: 429,
        jsonBody: {
          error: 'rate_limited',
          message: 'GitHub API rate limit reached. Try again later.',
          statusCode: 429,
        },
      };
    }

    return {
      status: 502,
      jsonBody: {
        error: 'github_api_error',
        message: 'Failed to save family tree to GitHub.',
        statusCode: 502,
      },
    };
  }
}

app.http('saveTree', {
  methods: ['PUT'],
  authLevel: 'anonymous', // Auth handled by SWA
  route: 'tree',
  handler: saveTree,
});
