// The roll call votes guide is a public SEO page. These checks keep its address, sitemap row and required links in place.
const test = require('node:test');
const assert = require('node:assert/strict');
const { GUIDES, sitemap, hub } = require('../apps/web/server/_seo_guides.js');

const SLUG = 'how-to-read-congressional-roll-call-votes';

test('roll call votes guide is listed once and has the required copy fields', async () => {
  const g = GUIDES[SLUG];
  assert.ok(g, 'guide slug is missing');
  assert.equal(g.published, '2026-12-28');
  const o = await g.build();
  assert.equal(o.h1, 'How to Read Congressional Roll Call Votes');
  assert.ok(o.desc.length >= 140 && o.desc.length <= 160, `meta description length ${o.desc.length}`);
  assert.ok(o.qa.length >= 4);
  for (const href of ['/votes', '/bills', '/members', '/how-it-works']) {
    assert.match(o.body, new RegExp(`href="${href}"`));
  }
  const text = `${o.h1} ${o.lead} ${o.desc} ${o.body} ${o.qa.flat().join(' ')} ${g.note} ${g.seoTitle}`;
  assert.equal(text.includes('\u2014'), false);
  assert.equal(text.includes('\u2013'), false);
});

test('guides sitemap includes the roll call votes guide', async () => {
  const urls = (await sitemap()).map(([u]) => u);
  assert.ok(urls.includes('/guides'));
  assert.ok(urls.includes(`/guides/${SLUG}`));
  assert.equal(urls.filter(u => u === `/guides/${SLUG}`).length, 1);
});

test('guides hub lists the roll call votes guide', async () => {
  const page = await hub();
  assert.match(page.body, new RegExp(`href="/guides/${SLUG}"`));
});
