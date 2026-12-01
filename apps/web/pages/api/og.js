// Same handler as before the move to Next.js; it lives in server/og.js.
import handler from '../../server/og';
import { legacy } from '../../lib/legacy';
import { ogQuery } from '@cr/shared';
export default legacy('og', handler, ogQuery);
export const config = {"api": {"responseLimit": false}, "maxDuration": 30};
