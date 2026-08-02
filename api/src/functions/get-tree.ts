import {
  app,
  HttpRequest,
  HttpResponseInit,
  InvocationContext,
} from '@azure/functions';
import { authorizeOwner } from '../lib/authorization';
import { getFile } from '../lib/github-client';

async function getTree(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  const authorizationFailure = authorizeOwner(request);
  if (authorizationFailure) {
    return authorizationFailure;
  }

  try {
    const result = await getFile('family-tree.json');

    if (!result) {
      // No file exists yet — return empty project
      return {
        status: 200,
        jsonBody: {
          data: { people: [], relationships: [] },
          meta: { sha: null, lastModified: null },
        },
      };
    }

    const data = JSON.parse(result.content);
    return {
      status: 200,
      jsonBody: {
        data,
        meta: { sha: result.sha, lastModified: new Date().toISOString() },
      },
    };
  } catch (error) {
    context.error('Failed to get tree:', error);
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
        message: 'Unable to fetch family tree from GitHub.',
        statusCode: 502,
      },
    };
  }
}

app.http('getTree', {
  methods: ['GET'],
  authLevel: 'anonymous', // Auth handled by SWA
  route: 'tree',
  handler: getTree,
});
