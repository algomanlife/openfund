import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export function releaseDiagnostics({ env = process.env, read = path => { try { return JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8')); } catch { return null; } } } = {}) {
  const backend=read('../../release-manifest.json'),frontend=read('../../react/release-manifest.json');
  const runtimeCommit = env.RENDER_GIT_COMMIT || null;
  const commit=runtimeCommit || backend?.commit;
  const manifestStale = runtimeCommit && backend?.commit ? runtimeCommit !== backend.commit : null;
  const matches=!!backend && !!frontend && backend.commit===frontend.commit && backend.version===frontend.version && backend.frontend.id===frontend.frontend.id && backend.backend.id===frontend.backend.id && commit===backend.commit;
  return {status:!backend||!frontend?'unversioned':matches?'matched':'mismatch',version:backend?.version || null,commit:commit || null,
    commitSource: runtimeCommit ? 'RENDER_GIT_COMMIT' : backend?.commit ? 'release-manifest.json' : 'unavailable',
    runtimeCommit, manifestStale, official: matches && backend.official === true,
    identityWarning: manifestStale ? 'The running commit differs from release-manifest.json. The manifest is stale and does not identify the deployed code.'
      : !runtimeCommit ? 'Runtime commit unavailable; the manifest commit alone does not prove which code is deployed.' : null,
    backend:backend?{version:backend.version,commit:backend.commit,id:backend.backend.id}:null,frontend:frontend?{version:frontend.version,commit:frontend.commit,id:frontend.frontend.id}:null,manifest:backend};
}
export const releaseManifestPath = fileURLToPath(new URL('../../release-manifest.json',import.meta.url));
