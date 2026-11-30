import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {nextVersion,requestedPatchVersion,requestedVersion,validateEnv,sha256,writeJson,treeHash,filesIn,root,releasePayloadFiles} from '../lib.mjs';
import {verify} from '../verify.mjs';
import {exactSecretScan} from '../check-secrets.mjs';
import {runtimeCmsUrl,runtimeConfigScript,depayWidgetApproved,depayExternalBundle} from '../../../apps/backend/runtime-config.js';
test('runtime CMS origin stays outside the immutable frontend and rejects unsafe production URLs',()=>{
 assert.equal(runtimeCmsUrl({CMS_PUBLIC_URL:'https://cms.openfi.cloud'},true),'https://cms.openfi.cloud');
 assert.equal(runtimeCmsUrl({VITE_DIRECTUS_HOST:'openfund-cms.onrender.com'},true),'https://openfund-cms.onrender.com');
 for(const raw of ['', 'http://localhost:8055', 'https://user:pass@cms.openfi.cloud', 'https://cms.openfi.cloud/path'])
  assert.throws(()=>runtimeCmsUrl({CMS_PUBLIC_URL:raw},true));
 const script=runtimeConfigScript({CMS_PUBLIC_URL:'https://cms.openfi.cloud',VITE_WALLETCONNECT_PROJECT_ID:'public-id'},true);
 assert.match(script,/cms\.openfi\.cloud/);
 assert.match(script,/public-id/);
 assert.doesNotMatch(script,/localhost/);
 assert.match(script,/"region":"GLOBAL"/);
 for(const hint of ['IRAN','iran','GLOBAL']) {
  const legacy=runtimeConfigScript({CMS_PUBLIC_URL:'https://cms.openfi.cloud',OPENFUND_REGION:hint},true);
  assert.match(legacy,/"region":"GLOBAL"/);
  assert.match(legacy,/"cmsUrl":"https:\/\/cms\.openfi\.cloud"/);
 }
});
test('the DePay widget is enabled by the integration id; an external bundle needs an https URL and a Subresource Integrity hash',()=>{
 const hash='sha384-'+'A'.repeat(64);
 const id='a42b60b9-ab0a-422e-ad3c-a5580d8ba64d';
 /* integration id alone: vendored same-origin bundle */
 assert.equal(depayWidgetApproved({VITE_DEPAY_INTEGRATION_ID:id}),true);
 for(const over of [{VITE_DEPAY_WIDGET:'0'},{VITE_DEPAY_INTEGRATION_ID:''},{VITE_DEPAY_INTEGRATION_ID:'bad id<script>'}])
  assert.equal(depayWidgetApproved({VITE_DEPAY_INTEGRATION_ID:id,...over}),false);
 const vendored=runtimeConfigScript({CMS_PUBLIC_URL:'https://cms.openfi.cloud',VITE_DEPAY_INTEGRATION_ID:id},true);
 assert.match(vendored,/"depayWidget":true/);assert.match(vendored,/"depayWidgetUrl":""/);assert.match(vendored,new RegExp(id));
 /* optional external bundle */
 const base={VITE_DEPAY_WIDGET_URL:'https://integrate.depay.com/widgets/v13.js',VITE_DEPAY_WIDGET_INTEGRITY:hash};
 assert.deepEqual(depayExternalBundle(base),{url:base.VITE_DEPAY_WIDGET_URL,integrity:hash});
 for(const over of [{VITE_DEPAY_WIDGET_URL:'http://integrate.depay.com/w.js'},{VITE_DEPAY_WIDGET_URL:''},{VITE_DEPAY_WIDGET_INTEGRITY:''},{VITE_DEPAY_WIDGET_INTEGRITY:'md5-abc'},{VITE_DEPAY_WIDGET_URL:'https://u:p@integrate.depay.com/w.js'}])
  assert.equal(depayExternalBundle({...base,...over}),null);
 assert.ok(depayExternalBundle({...base,VITE_DEPAY_WIDGET_URL:'http://localhost:9/w.js'},false));
 assert.equal(depayExternalBundle({...base,VITE_DEPAY_WIDGET_URL:'http://localhost:9/w.js'},true),null);
 const ext=runtimeConfigScript({CMS_PUBLIC_URL:'https://cms.openfi.cloud',VITE_DEPAY_INTEGRATION_ID:id,...base},true);
 assert.match(ext,/integrate\.depay\.com/);assert.match(ext,/depayWidgetIntegrity":"sha384-/);
 const off=runtimeConfigScript({CMS_PUBLIC_URL:'https://cms.openfi.cloud',VITE_DEPAY_WIDGET:'0',VITE_DEPAY_INTEGRATION_ID:id,...base},true);
 assert.match(off,/"depayWidget":false/);assert.doesNotMatch(off,/integrate\.depay\.com/);
});
test('version allocation preserves tags, increments all change categories and handles numeric ordering',()=>{
 assert.equal(nextVersion([]),'0.1.0');
 assert.equal(nextVersion(['v0.1.0'],'fix(wallet): connect'),'0.1.1');
 assert.equal(nextVersion(['v0.1.0'],'feat(journal): reports'),'0.2.0');
 assert.equal(nextVersion(['v0.1.0'],'feat!: changed contract'),'1.0.0');
 assert.equal(nextVersion(['v1.9.0','v1.10.0','invalid'],'docs: update'),'1.10.1');
});
test('explicit patch release cannot skip, reuse or change the release line',()=>{
 assert.equal(requestedPatchVersion('v0.4.3','0.4.4'),'0.4.4');
 for(const value of ['0.4.3','0.4.5','0.5.0','1.0.0'])assert.throws(()=>requestedPatchVersion('v0.4.3',value));
});
test('owner-approved version may choose the patch inside a newly allocated line, never skip a line or reuse a tag',()=>{
 const tags=['v0.4.4','v0.5.0'];
 const allocated=nextVersion(tags,'feat(web): roadmap page');
 assert.equal(allocated,'0.6.0');
 for(const ok of ['0.6.0','0.6.5'])assert.equal(requestedVersion({latest:'v0.5.0',requested:ok,allocated,tags}),ok);
 for(const bad of ['0.5.1','0.5.0','0.7.0','1.0.0','0.6','v0.6.5',''])assert.throws(()=>requestedVersion({latest:'v0.5.0',requested:bad,allocated,tags}));
 /* patch-only allocation keeps the strict next-patch rule */
 assert.equal(requestedVersion({latest:'v0.5.0',requested:'0.5.1',allocated:'0.5.1',tags}),'0.5.1');
 for(const bad of ['0.5.2','0.6.5'])assert.throws(()=>requestedVersion({latest:'v0.5.0',requested:bad,allocated:'0.5.1',tags}));
 /* a breaking change cannot be released inside the old major line */
 assert.throws(()=>requestedVersion({latest:'v0.5.0',requested:'0.6.5',allocated:'1.0.0',tags}));
 /* opt-in keep_minor_line: a feature batch may stay in the latest minor line, only when asked */
 const line=['v0.7.0','v0.8.0'];
 assert.throws(()=>requestedVersion({latest:'v0.8.0',requested:'0.8.5',allocated:'0.9.0',tags:line}));
 for(const ok of ['0.8.1','0.8.5'])assert.equal(requestedVersion({latest:'v0.8.0',requested:ok,allocated:'0.9.0',tags:line,keepMinorLine:true}),ok);
 for(const bad of ['0.8.0','0.7.9','0.9.0','0.10.0','0.8','v0.8.5'])assert.throws(()=>requestedVersion({latest:'v0.8.0',requested:bad,allocated:'0.9.0',tags:line,keepMinorLine:true}));
 assert.throws(()=>requestedVersion({latest:'v0.8.0',requested:'0.8.5',allocated:'1.0.0',tags:line,keepMinorLine:true}));
 assert.throws(()=>requestedVersion({latest:'v0.8.0',requested:'0.8.1',allocated:'0.8.1',tags:line,keepMinorLine:true}));
 assert.throws(()=>requestedVersion({latest:'v0.8.5',requested:'0.8.5',allocated:'0.9.0',tags:[...line,'v0.8.5'],keepMinorLine:true}));
 /* immutable tags cannot be reused */
 assert.throws(()=>requestedVersion({latest:'v0.6.5',requested:'0.6.5',allocated:'0.6.6',tags:[...tags,'v0.6.5']}));
});
test('release tests reject missing, shared and remote databases',()=>{
 for(const url of [undefined,'postgres://localhost/openfund_dev','postgres://db.example/openfund_ci'])assert.throws(()=>validateEnv({DATABASE_URL:url}));
 validateEnv({DATABASE_URL:'postgresql://localhost/openfund_release_ci'});
 assert.throws(()=>validateEnv({DATABASE_URL:'postgres://localhost/openfund',ALLOWED_DOMAINS:'example',SIM_TEST_MODE:'1'},'production'));
});
test('archive includes the footprint runtime modules and calibration loaded by the backend', () => {
 const files = new Set(releasePayloadFiles());
 for (const file of ['core.mjs', 'markets.mjs', 'calibration.json'])
  assert.ok(files.has(`packages/openfund-footprint/src/${file}`), `Missing archive dependency ${file}`);
 assert.ok(![...files].some(file => file.startsWith('packages/openfund-protocol/')));
});
test('payload verification rejects financial/runtime source tampering and version mismatches',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'openfund-release-test-'));
 try{
 fs.mkdirSync(path.join(dir,'react'));fs.writeFileSync(path.join(dir,'react/index.html'),'<html>actual bundle</html>');fs.mkdirSync(path.join(dir,'apps'));fs.writeFileSync(path.join(dir,'apps/backend.js'),'original');
 const m={tag:'v0.1.0',commit:'a'.repeat(40),frontend:{id:treeHash(path.join(dir,'react'))}};
 writeJson(path.join(dir,'release-manifest.json'),m);writeJson(path.join(dir,'react/release-manifest.json'),m);
 writeJson(path.join(dir,'file-checksums.json'),Object.fromEntries(filesIn(dir).map(f=>[f,sha256(fs.readFileSync(path.join(dir,f)))])));
 assert.equal(verify(dir,{version:'v0.1.0',commit:'a'.repeat(40)}).tag,'v0.1.0');
 assert.throws(()=>verify(dir,{version:'v0.1.1'}),/identity/);
 fs.writeFileSync(path.join(dir,'apps/backend.js'),'tampered');assert.throws(()=>verify(dir),/checksum/);
 fs.writeFileSync(path.join(dir,'react/index.html'),'stale');assert.throws(()=>verify(dir),/Frontend/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('publication refuses feature branches and unverified artifacts before creating tags',()=>{
 assert.throws(()=>execFileSync(process.execPath,['scripts/release/publish.mjs'],{cwd:root,env:{...process.env,GITHUB_REF:'refs/heads/feature'},stdio:'pipe'}));
});

test('manual publication requires the successful trusted CI secret check on the exact source commit',()=>{
 const sha='a'.repeat(40),scan={id:42,name:'Secret scan',head_sha:sha,app:{slug:'github-actions'},status:'completed',conclusion:'success'};
 assert.equal(exactSecretScan([scan],sha).id,42);
 for(const altered of [{...scan,head_sha:'b'.repeat(40)},{...scan,conclusion:'failure'},{...scan,status:'in_progress'},{...scan,app:{slug:'untrusted'}},{...scan,name:'Other scan'}])assert.equal(exactSecretScan([altered],sha),undefined);
 assert.equal(exactSecretScan([],sha),undefined);
});

test('release assets download through the API endpoint with bounded retries', async () => {
  const { releaseAssetBytes } = await import('../lib.mjs');
  const calls = [];
  const flaky = async (url, init) => {
    calls.push({ url, accept: init.headers.Accept });
    return calls.length < 3 ? new Response('gateway', { status: 504 }) : new Response('{"ok":true}', { status: 200 });
  };
  const bytes = await releaseAssetBytes('o/r', 42, { fetchImpl: flaky, delayMs: 1 });
  assert.equal(bytes.toString(), '{"ok":true}');
  assert.equal(calls.length, 3, 'two 504 responses are retried');
  assert.equal(calls[0].url, 'https://api.github.com/repos/o/r/releases/assets/42');
  assert.equal(calls[0].accept, 'application/octet-stream');
  let notFound = 0;
  await assert.rejects(releaseAssetBytes('o/r', 1, { fetchImpl: async () => { notFound++; return new Response('', { status: 404 }); }, delayMs: 1 }), /404/);
  assert.equal(notFound, 1, 'a 404 is not retried');
  await assert.rejects(releaseAssetBytes('o/r', 1, { attempts: 2, fetchImpl: async () => new Response('', { status: 504 }), delayMs: 1 }), /Cannot read release asset 1/);
});

test('the release tag push is authenticated without persisted checkout credentials', () => {
  /* release.yml checks out with persist-credentials: false; v0.8.0's first
     publish failed with "could not read Username" on the tag push. */
  const publish = fs.readFileSync(path.join(root, 'scripts/release/publish.mjs'), 'utf8')
  assert.match(publish, /run\('git',\['push','origin',`refs\/tags\/\$\{tag\}`\],\{env:\{[^}]*GIT_CONFIG_KEY_0:'http\.https:\/\/github\.com\/\.extraheader'/)
  assert.match(publish, /GH_TOKEN is required to push the release tag/)
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/release.yml'), 'utf8')
  assert.match(workflow, /persist-credentials: false/, 'checkout credentials stay unpersisted')
})
