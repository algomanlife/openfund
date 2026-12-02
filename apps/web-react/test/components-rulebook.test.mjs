/* OPS NEW1: the real CMS parser and Rulebook must render one catalog after a refresh. */
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { load, loadPage, cleanup, mockFetch, waitFor } from './support/dom.mjs';
const { mount } = await loadPage('../src/features/rulebook/Rulebook.tsx');
const { challengePlans } = await load('../src/data/challengePlans.ts');
afterEach(cleanup);
const LOCALES = ['fa', 'ar', 'en', 'ru', 'zh-CN', 'es', 'fr', 'de'];
const marker = 'STALE_OR_REFRESHED_CMS_CONFIGURATIONS_MUST_NOT_RENDER';
const rule = (id, content) => ({ section_key: id, status: 'published', review_status: 'current', translations: LOCALES.map(language_code => ({
  language_code, title: id === 'configurations' ? 'Challenge configurations' : 'Overview', paragraphs: [content],
})) });
const plans = challengePlans.map(p => ({ slug: p.slug, name: p.name.en, status: 'active', configuration: p }));
for (const locale of LOCALES) test(`NEW1 ${locale}: one catalog and TOC destination despite repeated CMS configuration rows`, async () => {
  mockFetch([
    ['/items/trading_rules?', { body: { data: [rule('overview', 'Overview remains visible'), rule('configurations', marker), rule('configurations', marker)] } }],
    ['/items/challenge_plans?', { body: { data: plans } }],
    [/./, { status: 503, body: {} }],
  ]);
  const view = await mount(`/${locale}/rulebook`, '/:locale/rulebook');
  await waitFor(() => assert.equal(view.container.querySelectorAll('section#configurations tbody tr').length, plans.length));
  assert.equal(view.container.querySelectorAll('section#configurations').length, 1);
  assert.equal(view.container.querySelectorAll('section#configurations h2').length, 1);
  assert.equal(view.container.querySelectorAll('.rulebook-sidebar a[href="#configurations"]').length, 1);
  assert.equal(view.container.querySelectorAll('.mobile-contents option[value="configurations"]').length, 1);
  assert.ok(!view.container.textContent.includes(marker));
  assert.equal(view.container.querySelectorAll('section#overview').length, 1);
  const ids = [...view.container.querySelectorAll('.rule-section[id]')].map(n => n.id);
  assert.equal(new Set(ids).size, ids.length);
  await view.click(view.container.querySelector('.rulebook-sidebar a[href="#configurations"]'));
  assert.equal(document.activeElement.id, 'configurations', 'TOC moves focus to the single catalog');
});
