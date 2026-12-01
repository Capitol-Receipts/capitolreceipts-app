import { describe, expect, it } from 'vitest';
import { appVersion, cimgQuery, cronParams, faceQuery, parseServerEnv } from '../schemas';
import { recordPath, slug } from '../urls';

describe('url helpers', () => {
  it('slugs names the way the public URLs expect', () => {
    expect(slug('Nancy Pelosi')).toBe('nancy-pelosi');
    expect(slug('José Serrano Jr.')).toBe('jose-serrano-jr');
    expect(slug('  --  ')).toBe('');
  });
  it('builds record paths', () => {
    expect(recordPath('member', 'P000197', 'Nancy Pelosi')).toBe('/member/P000197/nancy-pelosi');
    expect(recordPath('bill', '119-hr-1')).toBe('/bill/119-hr-1');
    expect(recordPath('member', 'P000197', 'Nancy Pelosi', 'es')).toBe('/es/member/P000197/nancy-pelosi');
  });
});

describe('request schemas', () => {
  it('accepts a normal face id and rejects path tricks', () => {
    expect(faceQuery.safeParse({ id: 'P000197' }).success).toBe(true);
    expect(faceQuery.safeParse({ id: '../etc/passwd' }).success).toBe(false);
  });
  it('only allows https image sources', () => {
    expect(cimgQuery.safeParse({ u: 'https://example.com/a.jpg' }).success).toBe(true);
    expect(cimgQuery.safeParse({ u: 'http://example.com/a.jpg' }).success).toBe(false);
  });
  it('checks cron job names and app versions', () => {
    expect(cronParams.safeParse({ job: 'daily-metrics' }).success).toBe(true);
    expect(cronParams.safeParse({ job: 'drop table' }).success).toBe(false);
    expect(appVersion.safeParse('1.2.3').success).toBe(true);
    expect(appVersion.safeParse('1.2.x').success).toBe(false);
  });
  it('reads server env without throwing on an empty environment', () => {
    expect(() => parseServerEnv({})).not.toThrow();
  });
});
