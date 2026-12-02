/**
 * The published Terms of Use version a buyer accepts (FIX2).
 *
 * The page /:locale/terms renders a published `legal_documents` row of type
 * 'terms' when one exists, else the built-in copy
 * (apps/web-react/src/features/legal/content.ts). The version of record follows
 * the same rule. A published row without a version names no text, so nothing can
 * be accepted until it has one: the caller refuses the order.
 */
export const BUILT_IN_TERMS_VERSION = '2026-12-02'

const fail = (status, error) => Object.assign(new Error(error), { status })

export async function publishedTermsVersion(q) {
  if ((await q.query(`SELECT to_regclass('public.legal_documents') AS t`)).rows[0].t === null) return BUILT_IN_TERMS_VERSION
  const { rows: [doc] } = await q.query(`SELECT version FROM legal_documents WHERE doc_type='terms' AND status='published' ORDER BY id DESC LIMIT 1`)
  return doc ? doc.version || null : BUILT_IN_TERMS_VERSION
}

/** The accepted version, or a refusal. Never invents an acceptance. */
export async function requireTermsAcceptance(q, body) {
  const version = await publishedTermsVersion(q)
  if (!version) throw fail(409, 'terms_not_published')
  if (body?.acceptTerms !== true) throw fail(400, 'terms_not_accepted')
  if (body.termsVersion !== version) throw fail(409, 'terms_version_mismatch')
  return version
}
