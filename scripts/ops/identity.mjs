#!/usr/bin/env node
/* OPS I1 — read-only release identity comparison.
 *
 * Compares, for one moment in time: the latest release tag, main, the live
 * /version of the web/API service and its served frontend manifest, Backstage
 * /health, the CMS health and server identity, docs/status/status.json and
 * render.yaml. It separates implemented / tested / merged / released /
 * deployed / verified, and never reports a release-manifest commit as the
 * deployed commit without runtime evidence (the stale-manifest case, OPS I3).
 *
 * Read-only: git plumbing on the local clone, `git ls-remote`, and HTTP GET.
 * No credentials are read, sent or printed; no mutation anywhere.
 *
 * Usage:
 *   node scripts/ops/identity.mjs [--json] [--offline]
 *     [--site https://openfi.cloud] [--backstage https://backstage.openfi.cloud]
 *     [--cms https://cms.openfi.cloud] [--remote origin] [--commit <sha>]
 * --commit asks where one commit stands (default: the main head).
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const SHA = /^[0-9a-f]{40}$/

/* Feature probes: read-only requests whose answer proves the running code is
 * at least a known merge. They bound the deployed commit when /version cannot
 * name it. Each probe names the merge that introduced the behaviour. */
export const PROBES = [
  { id: 'version-commit-source', merge: '12155033', label: 'OPS I3-rem /version commitSource (#301)',
    path: '/version', test: (status, body) => status !== 404 && body && Object.hasOwn(body, 'commitSource') },
  { id: 'terms-version', merge: 'e397b35b', label: 'FIX2 termsVersion in /purchases/plans (#300)',
    path: '/purchases/plans', test: (status, body) => status === 200 && body && Object.hasOwn(body, 'termsVersion') },
  { id: 'support-thread-read', merge: '6d95d65f', label: 'SP public support thread by reference (#299)',
    path: '/support/threads/OF-000000-AAAAAA', test: (status, body) => status === 404 && body?.error === 'message_not_found' },
]

export function parseArgs(argv) {
  const out = { json: false, offline: false, site: 'https://openfi.cloud', backstage: 'https://backstage.openfi.cloud', cms: 'https://cms.openfi.cloud', remote: 'origin', commit: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') out.json = true
    else if (a === '--offline') out.offline = true
    else if (['--site', '--backstage', '--cms', '--remote', '--commit'].includes(a)) out[a.slice(2)] = argv[++i]
    else throw new Error(`unknown argument ${a}`)
  }
  for (const k of ['site', 'backstage', 'cms']) {
    const u = new URL(out[k])
    if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw new Error(`${k} must be https`)
    out[k] = u.origin
  }
  if (out.commit && !/^[0-9a-f]{7,40}$/.test(out.commit)) throw new Error('--commit must be a hex SHA')
  return out
}

const git = (...args) => { try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return null } }

export function gitFacts(remote, commit) {
  const remoteMain = (git('ls-remote', remote, 'refs/heads/main') || '').split(/\s/)[0] || null
  const tags = (git('ls-remote', '--tags', '--refs', remote, 'v*') || '').split('\n').filter(Boolean)
    .map(l => { const [sha, ref] = l.split(/\s+/); return { sha, tag: ref.replace('refs/tags/', '') } })
    .filter(t => /^v\d+\.\d+\.\d+$/.test(t.tag))
    .sort((a, b) => b.tag.slice(1).split('.').map(Number).reduce((r, n, i) => r || n - a.tag.slice(1).split('.').map(Number)[i], 0))
  const latest = tags[0] || null
  /* annotated tags: ls-remote --refs gives the tag object; peel locally when present */
  const tagCommit = latest ? git('rev-parse', `${latest.tag}^{commit}`) || latest.sha : null
  const target = commit ? git('rev-parse', '--verify', `${commit}^{commit}`) : remoteMain
  const known = sha => Boolean(sha && git('cat-file', '-e', `${sha}^{commit}`) !== null)
  const ancestor = (a, b) => a && b && known(a) && known(b) ? git('merge-base', '--is-ancestor', a, b) !== null : null
  const time = sha => known(sha) ? git('show', '-s', '--format=%cI', sha) : null
  return { remoteMain, remoteMainAt: time(remoteMain), latestTag: latest?.tag ?? null, latestTagCommit: tagCommit, latestTagAt: time(tagCommit),
    target, targetAt: time(target), localHasMain: known(remoteMain), ancestor, known }
}

export function renderFacts(text) {
  const services = []
  let current = null
  for (const line of text.split('\n')) {
    if (/^\s{2}- /.test(line)) { current = {}; services.push(current) }
    if (!current) continue
    const m = line.match(/^\s{2,4}(?:- )?(name|runtime|numInstances|autoDeployTrigger|healthCheckPath|branch):\s*([^#\s]+)/)
    if (m && !(m[1] in current)) current[m[1]] = m[2]
  }
  return services.filter(s => s.name)
}

export function statusFacts(text) {
  const d = JSON.parse(text)
  return { updatedAt: d.updatedAt ?? null, release: d.release ?? null,
    services: (d.environments?.global?.services ?? []).map(s => ({ id: s.id, version: s.version ?? null, commit: s.commit ?? null, official: s.official ?? null, verifiedAt: s.verifiedAt ?? null, evidence: s.evidence ?? null })) }
}

async function get(base, path, fetchImpl) {
  try {
    const r = await fetchImpl(new URL(path, base), { headers: { accept: 'application/json', 'cache-control': 'no-cache' }, redirect: 'manual', signal: AbortSignal.timeout(15000) })
    let body = null
    try { body = await r.json() } catch { body = null }
    return { status: r.status, body }
  } catch (e) { return { status: null, body: null, error: e?.name === 'TimeoutError' ? 'timeout' : 'unreachable' } }
}
const sha40 = v => typeof v === 'string' && SHA.test(v) ? v : null

export async function liveFacts({ site, backstage, cms }, fetchImpl = fetch) {
  const bust = `?identity=${Date.now()}`
  const [version, frontend, bs, cmsPing, cmsInfo, ...probes] = await Promise.all([
    get(site, '/version' + bust, fetchImpl), get(site, '/react/release-manifest.json' + bust, fetchImpl),
    get(backstage, '/health', fetchImpl), get(cms, '/server/ping', fetchImpl), get(cms, '/server/info', fetchImpl),
    ...PROBES.map(p => get(site, p.path, fetchImpl)),
  ])
  const v = version.body || {}
  return {
    at: new Date().toISOString(),
    version: { status: version.status, error: version.error ?? null, releaseStatus: v.status ?? null, reportedCommit: sha40(v.commit),
      commitSource: v.commitSource ?? null, runtimeCommit: sha40(v.runtimeCommit), manifestStale: v.manifestStale ?? null,
      manifestCommit: sha40(v.backend?.commit ?? v.manifest?.commit), manifestVersion: v.manifest?.version ?? v.version ?? null,
      official: v.official ?? v.manifest?.official ?? null, identityWarning: v.identityWarning ?? null },
    frontend: { status: frontend.status, commit: sha40(frontend.body?.commit), version: frontend.body?.version ?? null, official: frontend.body?.official ?? null },
    backstage: { status: bs.status, error: bs.error ?? null, commit: sha40(bs.body?.commit) },
    cms: { ping: cmsPing.status, version: typeof cmsInfo.body?.data?.version === 'string' ? cmsInfo.body.data.version : null, infoStatus: cmsInfo.status },
    probes: PROBES.map((p, i) => ({ id: p.id, merge: p.merge, label: p.label, status: probes[i].status, present: probes[i].status == null ? null : Boolean(p.test(probes[i].status, probes[i].body)) })),
  }
}

/** The deployed web/API commit, only from runtime evidence; the stale-manifest case is named, never hidden. */
export function deployedIdentity(live, gitf) {
  if (!live || live.version.status == null) return { commit: null, basis: 'unreachable', stale: null, notes: ['/version unreachable: deployment unknown'] }
  const v = live.version, notes = []
  let commit = null, basis = 'unknown', stale = null
  if (v.runtimeCommit) {
    commit = v.runtimeCommit; basis = `runtime (${v.commitSource || 'RENDER_GIT_COMMIT'})`
    stale = v.manifestCommit ? v.runtimeCommit !== v.manifestCommit : null
  } else if (v.commitSource === 'release-manifest.json' || v.commitSource === 'unavailable') {
    basis = 'none — /version reports no runtime commit'
  } else if (!v.commitSource) {
    /* pre-I3 runtime: commit = RENDER_GIT_COMMIT || manifest.commit — indistinguishable unless they differ */
    if (v.reportedCommit && v.manifestCommit && v.reportedCommit !== v.manifestCommit) { commit = v.reportedCommit; basis = 'runtime (reported commit differs from the manifest)'; stale = true }
    else basis = 'none — the reported commit equals the manifest commit, so it may be the manifest alone'
  }
  let candidate = null
  /* feature probes bound the running code from below */
  const present = live.probes.filter(p => p.present)
  const newest = present.find(p => gitf?.known?.(p.merge)) // PROBES are ordered newest first
  const floor = newest ? { merge: newest.merge, label: newest.label } : null
  const manifestBelowFloor = floor && v.manifestCommit && gitf?.known?.(v.manifestCommit) && gitf?.known?.(floor.merge)
    ? gitf.ancestor(floor.merge, v.manifestCommit) === false : null
  if (manifestBelowFloor) {
    stale = true
    notes.push(`STALE MANIFEST: the running code includes ${floor.label} (${floor.merge}), which ${v.manifestCommit.slice(0, 8)} (release-manifest.json) does not contain. The manifest does not identify the deployed code.`)
  } else if (stale) notes.push(`STALE MANIFEST: runtime commit ${commit.slice(0, 8)} differs from release-manifest.json ${v.manifestCommit.slice(0, 8)}.`)
  else if (!commit && v.manifestCommit && manifestBelowFloor === false) {
    candidate = v.manifestCommit
    notes.push(`Manifest ${v.manifestCommit.slice(0, 8)} is consistent with the feature probes but is not runtime evidence; treat it as unproven.`)
  }
  if (!commit) notes.push(floor ? `Deployed commit UNKNOWN; the running code is at least ${floor.merge} (${floor.label}).` : 'Deployed commit UNKNOWN; no runtime evidence.')
  const web = commit || candidate
  if (live.backstage.commit && web && live.backstage.commit !== web)
    notes.push(`Backstage runs ${live.backstage.commit.slice(0, 8)} while the web/API service reports ${web.slice(0, 8)}: the two services are not on the same code.`)
  if (live.frontend.commit && v.manifestCommit && live.frontend.commit !== v.manifestCommit)
    notes.push(`The served web manifest ${live.frontend.commit.slice(0, 8)} differs from the API manifest ${v.manifestCommit.slice(0, 8)}.`)
  if (v.identityWarning) notes.push(`/version: ${v.identityWarning}`)
  return { commit, candidate, basis, stale, floor, notes }
}

/** implemented → tested → merged → released → deployed → verified, for one commit. */
export function stages(target, gitf, deployed, live) {
  if (!target) return null
  const on = (a, b) => gitf.ancestor(a, b)
  const merged = gitf.remoteMain ? on(target, gitf.remoteMain) : null
  const released = gitf.latestTagCommit ? on(target, gitf.latestTagCommit) : null
  let isDeployed = null, why = 'no runtime commit'
  if (deployed.commit) { isDeployed = on(target, deployed.commit); why = `runtime commit ${deployed.commit.slice(0, 8)}` }
  else if (deployed.floor && on(target, deployed.floor.merge)) { isDeployed = true; why = `running code includes ${deployed.floor.merge}` }
  const verified = isDeployed && live?.version.releaseStatus === 'matched' && live.version.official === true && deployed.stale === false &&
    live.backstage.commit && live.backstage.commit === deployed.commit && live.frontend.commit === deployed.commit
  return {
    commit: target,
    implemented: gitf.known(target) ? 'yes (commit exists)' : 'unknown locally — fetch first',
    tested: 'not determined here — read the CI result for this exact SHA (gh run list --commit)',
    merged: merged === null ? 'unknown' : merged ? `yes (in main ${gitf.remoteMain.slice(0, 8)})` : 'no',
    released: released === null ? 'unknown' : released ? `yes (in ${gitf.latestTag})` : `no (latest release ${gitf.latestTag ?? 'none'})`,
    deployed: isDeployed === null ? `unknown (${why})` : isDeployed ? `yes (${why})` : `no (${why})`,
    verified: verified ? 'yes (official, matched, web = API = Backstage = runtime commit)' : 'no — needs official matched /version, a non-stale manifest and equal web/API/Backstage commits',
  }
}

export function report(o) {
  const L = [], s = v => v == null ? '—' : String(v)
  L.push(`Openfund identity · ${o.at}`, '')
  L.push('Source (Git)')
  L.push(`  main            ${s(o.git.remoteMain)}  ${s(o.git.remoteMainAt)}`)
  L.push(`  latest release  ${s(o.git.latestTag)} → ${s(o.git.latestTagCommit)}  ${s(o.git.latestTagAt)}`)
  L.push(`  render.yaml     ${o.render.map(r => `${r.name}(${[r.runtime, r.numInstances && 'instances=' + r.numInstances, r.autoDeployTrigger && 'autoDeploy=' + r.autoDeployTrigger].filter(Boolean).join(' ')})`).join(', ')}`)
  L.push(`  status.json     updated ${s(o.status.updatedAt)}; recorded: ${o.status.services.map(x => `${x.id}=${s(x.version)}@${s(x.commit?.slice(0, 8))} (verified ${s(x.verifiedAt)})`).join('; ')}`)
  if (o.live) {
    const v = o.live.version
    L.push('', `Runtime (read ${o.live.at})`)
    L.push(`  /version        HTTP ${s(v.status)} ${s(v.releaseStatus)} · reported ${s(v.reportedCommit)} · source ${s(v.commitSource ?? 'not reported (pre-I3 runtime)')} · official ${s(v.official)}`)
    L.push(`  manifest        ${s(v.manifestVersion)} @ ${s(v.manifestCommit)}`)
    L.push(`  web manifest    HTTP ${s(o.live.frontend.status)} ${s(o.live.frontend.version)} @ ${s(o.live.frontend.commit)}`)
    L.push(`  Backstage       HTTP ${s(o.live.backstage.status)} @ ${s(o.live.backstage.commit)}`)
    L.push(`  CMS             ping ${s(o.live.cms.ping)} · version ${s(o.live.cms.version ?? 'not public')}`)
    for (const p of o.live.probes) L.push(`  probe           ${p.present ? 'present' : p.present === false ? 'absent ' : 'unknown'} ${p.label}`)
    L.push('', 'Deployed identity')
    L.push(`  web/API commit  ${s(o.deployed.commit ?? 'UNKNOWN')} (basis: ${o.deployed.basis})${o.deployed.candidate ? ` · unproven candidate ${o.deployed.candidate}` : ''}`)
    for (const n of o.deployed.notes) L.push(`  ! ${n}`)
  } else L.push('', 'Runtime: not read (--offline)')
  if (o.stages) {
    L.push('', `Where ${o.stages.commit.slice(0, 12)} stands`)
    for (const k of ['implemented', 'tested', 'merged', 'released', 'deployed', 'verified']) L.push(`  ${k.padEnd(12)} ${o.stages[k]}`)
  }
  return L.join('\n')
}

export async function main(argv = process.argv.slice(2), fetchImpl = fetch) {
  const args = parseArgs(argv)
  const gitf = gitFacts(args.remote, args.commit)
  const render = renderFacts(readFileSync(new URL('../../render.yaml', import.meta.url), 'utf8'))
  const status = statusFacts(readFileSync(new URL('../../docs/status/status.json', import.meta.url), 'utf8'))
  const live = args.offline ? null : await liveFacts(args, fetchImpl)
  const deployed = live ? deployedIdentity(live, gitf) : null
  const out = { at: new Date().toISOString(), git: { remoteMain: gitf.remoteMain, remoteMainAt: gitf.remoteMainAt, latestTag: gitf.latestTag, latestTagCommit: gitf.latestTagCommit, latestTagAt: gitf.latestTagAt, localHasMain: gitf.localHasMain },
    render, status, live, deployed, stages: stages(gitf.target, gitf, deployed ?? { commit: null, floor: null, stale: null }, live) }
  console.log(args.json ? JSON.stringify(out, null, 2) : report(out))
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch(e => { console.error(`identity: ${e.message}`); process.exitCode = 1 })
