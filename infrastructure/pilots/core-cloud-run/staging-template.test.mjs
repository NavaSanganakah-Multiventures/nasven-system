import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const raw = JSON.parse(readFileSync(new URL('./service.json.template', import.meta.url), 'utf8'));
function validate(t) {
  assert.equal(t.apiVersion, 'serving.knative.dev/v1');
  assert.equal(t.kind, 'Service');
  assert.equal(t.metadata.name, 'nasven-core-api-staging');
  const a = t.metadata.annotations;
  assert.deepEqual(a, {
    'run.googleapis.com/ingress': 'internal',
    'run.googleapis.com/invoker-iam-disabled': 'false',
    'run.googleapis.com/minScale': '0',
    'run.googleapis.com/maxScale': '3',
  });
  const spec = t.spec.template.spec;
  assert.deepEqual(t.spec.template.metadata.annotations, {
    'autoscaling.knative.dev/minScale': '0',
    'autoscaling.knative.dev/maxScale': '3',
    'run.googleapis.com/cpu-throttling': 'true',
    'run.googleapis.com/startup-cpu-boost': 'false',
  });
  assert.equal(spec.containerConcurrency, 10);
  assert.equal(spec.timeoutSeconds, 60);
  assert.equal(spec.serviceAccountName, '__APPROVED_CORE_STAGE_RUNTIME_IDENTITY__');
  assert.equal(spec.containers.length, 1);
  const c = spec.containers[0];
  assert.equal(c.image, '__APPROVED_ARTIFACT_IMAGE_BY_DIGEST__');
  assert.deepEqual(c.resources.limits, {cpu: '1', memory: '1Gi'});
  assert.deepEqual(c.ports, [{containerPort: 8080}]);
  assert.deepEqual(c.startupProbe.httpGet, {path: '/live', port: 8080});
  assert.equal(c.volumeMounts, undefined, 'no local durable vault');
  const env = new Map(c.env.map(e => [e.name, e]));
  assert.equal(env.has("PORT"), false, "Cloud Run injects PORT");
  assert.equal(c.startupProbe.httpGet.port, c.ports[0].containerPort);
  assert.equal(env.size, c.env.length, 'duplicate env');
  for (const [k,v] of Object.entries({
    NODE_ENV:'production', RUNTIME:'node-vps', PLATFORM:'cloud-run',
    USE_REAL_DB:'true', ALLOW_MOCK_FALLBACK:'false',
    DATABASE_POOL_MAX:'5', STORAGE_DRIVER:'r2',
    PYTHON_WORKER_URL:'https://unconfigured-worker.invalid',
    LIVEKIT_URL:'wss://unconfigured-media.invalid', SMTP_HOST:'unconfigured-mail.invalid',
    R2_ACCOUNT_ID:'__APPROVED_STAGING_R2_ACCOUNT_ID__', R2_BUCKET:'__APPROVED_STAGING_R2_BUCKET__',
    API_PUBLIC_URL:'__APPROVED_STAGE_SERVICE_URL__', OIDC_ISSUER:'__APPROVED_STAGE_OIDC_ISSUER__',
    ACCOUNT_LOGIN_URL:'__APPROVED_STAGE_LOGIN_URL__', CLIENT_PORTAL_URL:'__APPROVED_STAGE_CLIENT_PORTAL_URL__',
    ALLOWED_ORIGINS:'__APPROVED_STAGE_ORIGINS__', ADMIN_ALLOWED_IPS:'__APPROVED_STAGE_ADMIN_PERIMETER__',
  })) assert.deepEqual(env.get(k), {name:k,value:v});
  const refs = ['DATABASE_URL','JWT_ACCESS_SECRET','JWT_REFRESH_SECRET','OIDC_PRIVATE_KEY',
    'INTERNAL_WORKER_SECRET','MIGRATION_ADMIN_SECRET','PORTAL_ENCRYPTION_KEY','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY'];
  assert.equal(env.size, 18 + refs.length, 'unexpected env');
  for (const k of refs) assert.deepEqual(env.get(k), {name:k,valueFrom:{secretKeyRef:{
    name:'__APPROVED_STAGE_'+k+'_RESOURCE__', key:'__APPROVED_STAGE_'+k+'_VERSION__',
  }}});
  assert.deepEqual(t.spec.traffic, [{latestRevision:true,percent:100}]);
}
test('fixed private request-based staged design is unresolved and non-deployable',()=>validate(raw));
test('reject public access, billing drift, warm instances, live DB, image tag or fallback',()=>{
  for (const change of [
    t=>t.spec.template.spec.containers[0].ports[0].containerPort=3000,
    t=>t.spec.template.spec.containers[0].startupProbe.httpGet.port=3000,
    t=>t.spec.template.spec.containers[0].env.push({name:"PORT",value:"3000"}),
    t=>t.spec.template.spec.containers[0].env.find(e=>e.name==="PLATFORM").value="vps",
    t=>t.spec.template.spec.containers[0].env.find(e=>e.name==="ADMIN_ALLOWED_IPS").value="",
    t=>t.metadata.annotations['run.googleapis.com/ingress']='all',
    t=>t.metadata.annotations['run.googleapis.com/invoker-iam-disabled']='true',
    t=>t.spec.template.metadata.annotations['run.googleapis.com/cpu-throttling']='false',
    t=>t.metadata.annotations['run.googleapis.com/minScale']='1',
    t=>t.spec.template.spec.containers[0].env.find(e=>e.name==='DATABASE_URL').valueFrom.secretKeyRef.key='latest',
    t=>t.spec.template.spec.containers[0].image='registry/image:latest',
    t=>t.spec.template.spec.containers[0].env.find(e=>e.name==='ALLOW_MOCK_FALLBACK').value='true',
    t=>t.spec.template.spec.containers[0].env.find(e=>e.name==='STORAGE_DRIVER').value='local',
  ]) { const candidate=structuredClone(raw); change(candidate); assert.throws(()=>validate(candidate)); }
});

import {checkPrerequisites} from './check-prerequisites.mjs';
test('block missing runtime dependencies and unsafe admin substitutions',()=>{
  const external = "env.PLATFORM === 'cloud-run' ? new WorkersSchedulerAdapter() : new NodeSchedulerAdapter()";
  const guarded = 'assertCloudRunRuntime({});\nconst server = serve({})';
  assert.throws(()=>checkPrerequisites('', guarded, '192.0.2.1'), /956/);
  assert.throws(()=>checkPrerequisites(external, '', '192.0.2.1'), /963/);
  for (const prefix of ['// ', '/* ', 'if (false) '])
    assert.throws(()=>checkPrerequisites(external,prefix+guarded+' */','192.0.2.1'), /963/);
  for (const value of ['103.21.*', '', undefined, '__APPROVED_STAGE_ADMIN_PERIMETER__', '0.0.0.0/0', '::/0', '192.0.2.1/33', '192.0.2.1,'])
    assert.throws(()=>checkPrerequisites(external,guarded,value),/ADMIN_ALLOWED_IPS/);
  checkPrerequisites(external, guarded, '192.0.2.1/32,2001:db8::1/128');
});

import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('verify port wiring and exercise the candidate checkout CLI',()=>{
  const read = path=>readFileSync(new URL('../../../backend/services/core-api/src/'+path,import.meta.url),'utf8');
  assert.match(read('core/config/env.ts'),/PORT: Number\(process\.env\.PORT \|\| 3000\)/);
  assert.match(read('server.ts'),/const listenPort = env\.PORT;[\s\S]*port: listenPort,/);
  const cli = fileURLToPath(new URL('./check-prerequisites.mjs',import.meta.url));
  const result = spawnSync(process.execPath,[cli],{encoding:'utf8',env:{ADMIN_ALLOWED_IPS:''}});
  assert.equal(result.status,1);
  assert.match(result.stderr,/Error: (Blocked until #956|Blocked until #963|Invalid staging ADMIN_ALLOWED_IPS)/);
});
