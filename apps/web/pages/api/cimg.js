// Same handler as before the move to Next.js; it lives in server/cimg.js.
import handler from '../../server/cimg';
import { legacy } from '../../lib/legacy';
import { cimgQuery } from '@cr/shared';
export default legacy('cimg', handler, cimgQuery);
export const config = {"api": {"responseLimit": false}};
