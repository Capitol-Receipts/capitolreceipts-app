// Same handler as before the move to Next.js; it lives in server/face.js.
import handler from '../../server/face';
import { legacy } from '../../lib/legacy';
import { faceQuery } from '@cr/shared';
export default legacy('face', handler, faceQuery);
export const config = {"api": {"responseLimit": false}};
