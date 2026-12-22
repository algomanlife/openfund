#!/usr/bin/env node
/* Post-deploy CMS public-read check (issue #347). Read-only and idempotent.
 *
 * Requests every Directus collection and field the public pages and the site
 * search index query, through the site's same-origin snapshot proxy
 * (`/cms/items/…`, apps/backend/cms-snapshot.js), and fails when any of them
 * is not served live:
 *   - 403 / 503 / any non-200 status (a 403 from Directus becomes 503
 *     `content_unavailable` at the proxy when no snapshot exists);
 *   - a 200 served from the stored snapshot (`X-Openfund-Content: snapshot`):
 *     the live CMS refused the read and old content is being shown;
 *   - a body without a Directus `data` member.
 *
 * The query list mirrors the public client (apps/web-react/src/cms/client.ts and
 * the feature clients) and apps/backend/site-search.js;
 * scripts/ops/test/cms-public-read-check.test.mjs fails when the source
 * queries a collection this list does not cover.
 *
 *   node scripts/ops/cms-public-read-check.mjs [origin]      (default $CMS_CHECK_ORIGIN or https://openfi.cloud)
 * Exit 0: every read is live. Exit 1: drift, with one line per failing read. */
import { pathToFileURL } from 'node:url'

const I = (c, q) => ({ collection: c, path: `/cms/items/${c}?${q}` })
const T = 'translations.language_code'

/** collection → the public queries (fields and filter fields as the pages request them) */
export const PUBLIC_READS = [
  I('ui_messages', `fields=key,namespace,status,${T},translations.value&filter[status][_eq]=published&filter[namespace][_eq]=react&limit=1`),
  I('challenge_plans', 'fields=slug,name,status,configuration&filter[status][_eq]=active&limit=1'),
  I('home_content', 'fields=*,translations.*'),
  I('faqs', `fields=slug,sort,category,page,${T},translations.question,translations.answer,translations.links&filter[status][_eq]=published&filter[page][_eq]=faq&sort=sort&limit=1`),
  I('faq_categories', `fields=id,slug,sort,icon,${T},translations.label,translations.description&filter[status][_eq]=published&sort=sort&limit=1`),
  I('trading_rules', 'fields=section_key,review_status,translations.*&filter[status][_eq]=published&sort=sort&limit=1'),
  I('legal_documents', 'fields=doc_type,version,translations.*&filter[status][_eq]=published&sort=-id&limit=1'),
  I('footer_links', `fields=destination,${T},translations.label&filter[status][_eq]=published&sort=sort&limit=1`),
  /* #347: `icon` was missing on production */
  I('navigation_items', `fields=route,visible,icon,${T},translations.label,translations.description&filter[status][_eq]=published&filter[location][_eq]=public_header&filter[visible][_eq]=true&sort=sort&limit=1`),
  I('pages', 'fields=slug,translations.*&filter[status][_eq]=published&limit=1'),
  I('terminal_sections', 'fields=id,illustration,support_url,translations.*&filter[status][_eq]=published&sort=sort&limit=1'),
  I('learning_paths', `fields=slug,path_key,sort,level,${T},translations.eyebrow,translations.title,translations.summary,translations.outcomes,lessons.id,lessons.slug,lessons.sort,lessons.minutes,lessons.glossary,lessons.tools,lessons.${T},lessons.translations.title,lessons.translations.summary,lessons.translations.takeaways,lessons.translations.blocks&filter[status][_eq]=published&sort=sort&limit=1`),
  I('glossary_terms', `fields=slug,sort,tool,lessons,${T},translations.term,translations.short,translations.definition&filter[status][_eq]=published&sort=sort&limit=1`),
  I('tools', `fields=slug,category,${T},translations.name,translations.tagline,translations.about,translations.method,translations.assumptions,translations.limitations&filter[status][_eq]=published&sort=sort&limit=1`),
  I('referral_content', 'fields=program_state,translations.*'),
  I('governance_milestones', `fields=key,milestone_status,${T},translations.title,translations.body&filter[status][_eq]=published&sort=sort&limit=1`),
  I('governance_content_blocks', `fields=key,${T},translations.body&filter[status][_eq]=published&limit=1`),
  I('site_settings', 'fields=support_email,legal_email,technical_email,community_email'),
  /* #347: the collection was missing on production */
  I('site_campaigns', `fields=*,${T},translations.headline,translations.body,translations.cta_label,translations.image_alt&filter[status][_eq]=published&filter[active][_eq]=true&sort=-priority&limit=1`),
  I('site_guides', 'fields=id,version,cookie_days,pages,regions,steps.id,steps.sort,steps.status,steps.media_kind,steps.video_mp4,steps.video_webm,steps.image,steps.poster,steps.subtitles_fa,steps.subtitles_en,steps.title_fa,steps.title_en,steps.body_fa,steps.body_en&filter[status][_eq]=published&filter[active][_eq]=true&sort=-id&limit=1'),
  I('bug_bounty_tiers', 'fields=severity,reward_min_usd,reward_max_usd,status&filter[status][_eq]=published&limit=1'),
  I('bug_bounty_hall_of_fame', 'fields=id,display_name,profile_url,year,severity,consent&filter[status][_eq]=published&filter[consent][_eq]=true&sort=-year&limit=1'),
  I('developer_docs', `fields=slug,section,sort,source_path,last_verified_commit,last_verified_at,${T},translations.title,translations.body&filter[status][_eq]=published&sort=sort&limit=1`),
  I('whitepaper_documents', `fields=slug,version,published_on,updated_on,${T},translations.title,translations.subtitle,translations.abstract,translations.revision_note,translations.seo_title,translations.seo_description&filter[status][_eq]=published&limit=1`),
  I('whitepaper_chapters', `fields=slug,sort,${T},translations.kicker,translations.title,translations.summary,translations.blocks&filter[status][_eq]=published&sort=sort&limit=1`),
  I('whitepaper_datasets', `fields=key,kind,unit,data,sources,${T},translations.title,translations.caption,translations.note,translations.labels&filter[status][_eq]=published&limit=1`),
  I('whitepaper_references', `fields=key,sort,kind,title,publisher,url,published_on,accessed_on,${T},translations.note&filter[status][_eq]=published&sort=sort&limit=1`),
  /* site search index (apps/backend/site-search.js) */
  I('search_synonyms', 'fields=id,terms&filter[status][_eq]=published&limit=1'),
  I('search_suggestions', `fields=id,sort,route,${T},translations.label&filter[status][_eq]=published&sort=sort&limit=1`),
]

/** one read → null when served live, else a short reason */
async function probe(origin, read, fetchImpl) {
  let res
  try { res = await fetchImpl(new URL(read.path, origin), { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20000) }) }
  catch (e) { return `request failed (${e?.name || 'error'})` }
  if (res.status !== 200) {
    let code = ''
    try { const body = await res.json(); code = body?.error ? ` ${String(body.error).slice(0, 40)}` : '' } catch { /* not JSON */ }
    return `HTTP ${res.status}${code}`
  }
  const source = res.headers.get('x-openfund-content')
  if (source === 'snapshot') return 'served from snapshot: the live CMS refused the read'
  try { if ((await res.json())?.data == null) return 'no data member' } catch { return 'not JSON' }
  return null
}

export async function checkPublicReads({ origin, fetchImpl = fetch, reads = PUBLIC_READS } = {}) {
  const failures = []
  for (const read of reads) {
    const reason = await probe(origin, read, fetchImpl)
    if (reason) failures.push({ collection: read.collection, path: read.path.split('?')[0], reason })
  }
  return { origin, checked: reads.length, failures }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = process.argv[2] || process.env.CMS_CHECK_ORIGIN || 'https://openfi.cloud'
  if (!/^https:\/\/[^/]+\/?$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(origin)) { console.error('origin must be an https site origin (or http on loopback)'); process.exit(2) }
  const { checked, failures } = await checkPublicReads({ origin })
  for (const f of failures) console.log(`FAIL ${f.collection} ${f.path}: ${f.reason}`)
  console.log(`CMS public reads via ${origin}/cms: ${checked - failures.length}/${checked} live${failures.length ? `, ${failures.length} failing (issue #347 runbook: docs/operations/CMS_SCHEMA_APPLY.md)` : ''}`)
  process.exit(failures.length ? 1 : 0)
}
