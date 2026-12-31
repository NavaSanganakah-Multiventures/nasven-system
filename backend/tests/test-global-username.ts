// Requires a disposable local PostgreSQL database migrated through 0111.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';

async function request(path: string, token = '', body?: object, method = body ? 'POST' : 'GET') {
  const response = await app.request('/api/v1/auth/' + path, {
    method, headers: { 'Content-Type': 'application/json', Authorization: token ? 'Bearer ' + token : '' },
    body: JSON.stringify(body),
  });
  const json = await response.json() as {data?: {devOtp?: string; tokens?: {accessToken: string}; username?: string | null}};
  return {status: response.status, data: json.data};
}

async function account() {
  const email = randomUUID() + '@example.invalid';
  const password = randomUUID() + 'Aa1!';
  const reg = await request('register', '', {email, password, fullName: 'Username Test'});
  assert.equal(reg.status, 201);
  assert.equal((await request('verify-email', '', {email, otp: reg.data?.devOtp})).status, 200);
  const login = await request('login', '', {email, password});
  const token = login.data?.tokens?.accessToken;
  assert.ok(token);
  const user = await db.query('SELECT id FROM users WHERE email = $1', [email]);
  return {id: user.rows[0].id, token};
}

async function run() {
  assert.equal(process.env.NODE_ENV, 'test');
  assert.equal(process.env.USE_REAL_DB, 'true');
  assert.equal(new URL(process.env.DATABASE_URL!).hostname, '127.0.0.1');
  const name = 'n' + randomUUID().slice(0, 8);
  const claim = (token: string, username: string) => request('username', token, {username}, 'PUT');
  assert.equal((await request('username')).status, 401);
  assert.equal((await claim('', name)).status, 401);
  const people = [await account(), await account()];
  assert.equal((await request('username', people[0].token)).data?.username, null);
  assert.equal((await claim(people[0].token, 'bad name')).status, 400);
  const responses = await Promise.all(people.map((p, i) => claim(p.token, i ? name : name.toUpperCase())));
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
  const winner = responses.findIndex(r => r.status === 200);
  const a = people[winner], b = people[1 - winner];
  assert.equal((await claim(a.token, name)).status, 200);
  assert.equal((await claim(a.token, name + '2')).status, 409);
  assert.equal((await request('username', a.token)).data?.username, name);
  const insert = 'INSERT INTO vartalekh_author_profiles (user_id, username) VALUES ($1,$2)';
  await assert.rejects(db.query(insert, [b.id, name]), {code: '23505'});
  await assert.rejects(db.query(insert, [a.id, name + '2']), {code: '23505'});
  assert.equal((await db.query('SELECT 1 FROM vartalekh_author_profiles WHERE user_id=$1', [a.id])).rows.length, 0);
  await db.query(insert, [a.id, ' ' + name.toUpperCase() + ' ']);
  assert.equal((await db.query('SELECT username FROM vartalekh_author_profiles WHERE user_id=$1', [a.id])).rows[0].username, name);
  await db.query('UPDATE vartalekh_author_profiles SET username=$2 WHERE user_id=$1', [a.id, name + '3']);
  assert.equal((await request('username', a.token)).data?.username, name + '3');
  assert.equal((await claim(b.token, name + '3')).status, 409);
  assert.equal((await claim(b.token, name)).status, 200);
  console.log('PASS: verified accounts, privacy, retries, concurrent conflicts, VartaLekh synchronization');
}
run().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
