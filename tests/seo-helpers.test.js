// Public record pages are built on the server from database text. esc() is what keeps a name or bill title from
// injecting HTML; slug() and P() build the permanent addresses search engines index.
const test = require('node:test');
const assert = require('node:assert/strict');
const { esc, slug, P } = require('../apps/web/server/_seo_lib.js');

test('esc neutralises HTML', () => {
  assert.equal(esc('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  assert.equal(esc('Tom & Jerry'), 'Tom &amp; Jerry');
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
});

test('slug makes stable, short, ascii addresses', () => {
  assert.equal(slug('Nancy Pelosi'), 'nancy-pelosi');
  assert.equal(slug('Alexandria Ocasio-Cortez'), 'alexandria-ocasio-cortez');
  assert.equal(slug('Ben Ray Luján'), 'ben-ray-lujan');
  assert.equal(slug("Beto O'Rourke"), 'beto-orourke');
  assert.equal(slug('AT&T Inc.'), 'at-and-t-inc');
  assert.equal(slug(''), '');
  assert.ok(slug('a '.repeat(100)).split('-').length <= 9);
  assert.ok(slug('x'.repeat(200)).length <= 70);
});

test('P builds record paths', () => {
  assert.equal(P('member', 'P000197', 'Nancy Pelosi'), '/member/P000197/nancy-pelosi');
  assert.equal(P('stock', 'BRK.B', ''), '/stock/BRK.B');
  assert.equal(P('bill', '119/hr/1', 'One Big Beautiful Bill Act'), '/bill/119%2Fhr%2F1/one-big-beautiful-bill-act');
});

test('racePath matches the canonical race slug used by pages and sitemaps', () => {
  const { racePath } = require('../apps/web/server/_seo_people.js');
  assert.equal(racePath('H-CA-11'), '/race/H-CA-11/2026-californias-11th-district-house-race');
  assert.equal(racePath('H-AK-00'), '/race/H-AK-00/2026-alaska-at-large-house-race');
  assert.equal(racePath('S-AL'), '/race/S-AL/2026-alabama-senate-race');
  assert.equal(racePath('S-FL-SP'), '/race/S-FL-SP/2026-florida-senate-race-special');
});

test('canonical person and stock slugs drop Voteview names and short company names', () => {
  assert.equal(P('past-member', 'B000890', 'William Broomfield'), '/past-member/B000890/william-broomfield');
  assert.notEqual(P('past-member', 'B000890', 'William S. Broomfield'), P('past-member', 'B000890', 'William Broomfield'));
  assert.equal(P('stock', 'NVDA', 'NVIDIA Corporation'), '/stock/NVDA/nvidia-corporation');
  assert.notEqual(P('stock', 'NVDA', 'NVIDIA'), P('stock', 'NVDA', 'NVIDIA Corporation'));
  assert.equal(P('member', 'A000055', 'Robert B. Aderholt'), '/member/A000055/robert-b-aderholt');
});
