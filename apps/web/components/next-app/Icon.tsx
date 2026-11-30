import { ICONS } from '../../lib/next-app/icons';

const camel = (k: string) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

/** One of the app's own icons, drawn with the same attributes as the live screen. */
export function Icon({ n }: { n: string }) {
  const d = ICONS[n];
  if (!d) return null;
  const props: Record<string, string> = {};
  for (const [k, v] of Object.entries(d.a)) props[k === 'class' ? 'className' : camel(k)] = v;
  return <svg {...props} dangerouslySetInnerHTML={{ __html: d.i }} />;
}
