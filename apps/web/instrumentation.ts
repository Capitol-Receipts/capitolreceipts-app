import { parseServerEnv } from '@cr/shared';

// Runs once when the server starts. A malformed environment variable stops the deploy from serving
// instead of failing later in a request.
export function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') parseServerEnv();
}
