import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import test from 'node:test'
import worker, { extractBearerToken, redactPath } from '../src/worker.js'

// --- Minimal ASN.1 DER encoder for generating real X.509 test certificate chains ---

function derLen(len) {
  if (len < 0x80) return Buffer.from([len])
  const bytes = []
  let n = len
  while (n > 0) {
    bytes.unshift(n & 0xff)
    n >>= 8
  }
  return Buffer.from([0x80 | bytes.length, ...bytes])
}

function derTlv(tag, content) {
  const buf = Buffer.isBuffer(content) ? content : Buffer.concat(content)
  return Buffer.concat([Buffer.from([tag]), derLen(buf.length), buf])
}

function derSeq(...items) {
  return derTlv(0x30, items)
}

function derSet(...items) {
  return derTlv(0x31, items)
}

function derInt(numOrBuf) {
  let buf = Buffer.isBuffer(numOrBuf) ? numOrBuf : Buffer.from([numOrBuf])
  if (buf[0] & 0x80) buf = Buffer.concat([Buffer.from([0]), buf])
  return derTlv(0x02, buf)
}

function derOid(oidStr) {
  const parts = oidStr.split('.').map(Number)
  const out = [parts[0] * 40 + parts[1]]
  for (let i = 2; i < parts.length; i++) {
    let val = parts[i]
    const stack = [val & 0x7f]
    val >>= 7
    while (val > 0) {
      stack.unshift((val & 0x7f) | 0x80)
      val >>= 7
    }
    out.push(...stack)
  }
  return derTlv(0x06, Buffer.from(out))
}

function derName(commonName) {
  return derSeq(derSet(derSeq(derOid('2.5.4.3'), derTlv(0x0c, Buffer.from(commonName, 'utf8')))))
}

function derUtcTime(date) {
  const pad = (n) => String(n).padStart(2, '0')
  const s =
    `${pad(date.getUTCFullYear() % 100)}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  return derTlv(0x17, Buffer.from(s, 'ascii'))
}

function derBitString(bytes) {
  return derTlv(0x03, Buffer.concat([Buffer.from([0]), bytes]))
}

function createSignedCert({ subjectCn, issuerCn, publicKey, issuerKey, issuerHash = 'sha256', serial = 1, notBefore, notAfter }) {
  const sigAlgOid = issuerHash === 'sha384' ? '1.2.840.10045.4.3.3' : '1.2.840.10045.4.3.2'
  const sigAlg = derSeq(derOid(sigAlgOid))
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  const tbs = derSeq(
    derTlv(0xa0, derInt(2)), // v3
    derInt(serial),
    sigAlg,
    derName(issuerCn),
    derSeq(derUtcTime(notBefore), derUtcTime(notAfter)),
    derName(subjectCn),
    spki
  )
  const sigDer = sign(issuerHash, tbs, { key: issuerKey, dsaEncoding: 'der' })
  return derSeq(tbs, sigAlg, derBitString(sigDer))
}

function b64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function buildTestChain() {
  const rootKeys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const rootP384 = generateKeyPairSync('ec', { namedCurve: 'secp384r1' })
  const interKeys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const leafKeys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })

  const now = Date.now()
  const notBefore = new Date(now - 24 * 60 * 60 * 1000)
  const notAfter = new Date(now + 365 * 24 * 60 * 60 * 1000)

  const rootDer = createSignedCert({
    subjectCn: 'Test Apple Root G3',
    issuerCn: 'Test Apple Root G3',
    publicKey: rootP384.publicKey,
    issuerKey: rootP384.privateKey,
    issuerHash: 'sha384',
    serial: 1,
    notBefore,
    notAfter,
  })
  const interDer = createSignedCert({
    subjectCn: 'Test WWDR Intermediate',
    issuerCn: 'Test Apple Root G3',
    publicKey: interKeys.publicKey,
    issuerKey: rootP384.privateKey,
    issuerHash: 'sha384',
    serial: 2,
    notBefore,
    notAfter,
  })
  const leafDer = createSignedCert({
    subjectCn: 'Test StoreKit Leaf',
    issuerCn: 'Test WWDR Intermediate',
    publicKey: leafKeys.publicKey,
    issuerKey: interKeys.privateKey,
    issuerHash: 'sha256',
    serial: 3,
    notBefore,
    notAfter,
  })

  const rootSha256 = createHash('sha256').update(rootDer).digest('hex')
  const x5c = [leafDer.toString('base64'), interDer.toString('base64'), rootDer.toString('base64')]

  const untrustedRootDer = createSignedCert({
    subjectCn: 'Rogue Root',
    issuerCn: 'Rogue Root',
    publicKey: rootKeys.publicKey,
    issuerKey: rootKeys.privateKey,
    issuerHash: 'sha256',
    serial: 99,
    notBefore,
    notAfter,
  })

  return {
    rootSha256,
    x5c,
    leafPrivateKey: leafKeys.privateKey,
    untrustedX5c: [leafDer.toString('base64'), interDer.toString('base64'), untrustedRootDer.toString('base64')],
  }
}

function signJws(payload, chain, { headerOverride = {}, signKey = chain.leafPrivateKey } = {}) {
  const header = { alg: 'ES256', x5c: chain.x5c, ...headerOverride }
  const h = b64url(JSON.stringify(header))
  const p = b64url(JSON.stringify(payload))
  const sig = sign('sha256', Buffer.from(`${h}.${p}`), { key: signKey, dsaEncoding: 'ieee-p1363' })
  return `${h}.${p}.${b64url(sig)}`
}

// --- In-memory D1 mock matching exact SQL statements in worker.js ---

function createMockD1() {
  const users = new Map()
  const events = []
  const suggestions = []
  let nextEventId = 1
  let nextSugId = 1

  return {
    users,
    events,
    suggestions,
    batchCalls: 0,
    async batch(stmts) {
      this.batchCalls++
      const out = []
      for (const stmt of stmts) {
        if (stmt._sql.startsWith('SELECT')) {
          const row = await stmt.first()
          out.push({ results: row ? [row] : [], success: true })
        } else {
          out.push(await stmt.run())
        }
      }
      return out
    },
    prepare(sql) {
      return {
        _sql: sql,
        _params: [],
        bind(...params) {
          this._params = params
          return this
        },
        async first() {
          if (sql.includes('SELECT user_id FROM users WHERE token_hash = ?')) {
            const [hash] = this._params
            for (const u of users.values()) {
              if (u.token_hash === hash) return { user_id: u.user_id }
            }
            return null
          }
          if (sql.includes('SELECT user_id, token_version, created_at FROM users WHERE user_id = ?')) {
            const [uid] = this._params
            const u = users.get(uid)
            return u ? { user_id: u.user_id, token_version: u.token_version, created_at: u.created_at } : null
          }
          if (sql.includes('SELECT COUNT(*) AS cnt FROM events WHERE user_id = ?')) {
            const [uid] = this._params
            return { cnt: events.filter((e) => e.user_id === uid).length }
          }
          throw new Error(`Unhandled first() SQL: ${sql}`)
        },
        async all() {
          if (sql.includes('SELECT payload_json FROM (SELECT id, payload_json FROM events WHERE user_id = ?')) {
            const [uid, limit] = this._params
            const matched = events
              .filter((e) => e.user_id === uid)
              .sort((a, b) => b.id - a.id)
              .slice(0, limit)
              .sort((a, b) => a.id - b.id)
              .map((e) => ({ payload_json: e.payload_json }))
            return { results: matched }
          }
          if (sql.includes('FROM suggestions WHERE user_id = ? AND status = ?')) {
            const [uid, status, limit] = this._params
            const matched = suggestions
              .filter((s) => s.user_id === uid && s.status === status)
              .sort((a, b) => b.id - a.id)
              .slice(0, limit)
            return { results: matched }
          }
          if (sql.includes('FROM suggestions WHERE user_id = ? ORDER BY id DESC')) {
            const [uid, limit] = this._params
            const matched = suggestions
              .filter((s) => s.user_id === uid)
              .sort((a, b) => b.id - a.id)
              .slice(0, limit)
            return { results: matched }
          }
          throw new Error(`Unhandled all() SQL: ${sql}`)
        },
        async run() {
          if (sql.startsWith('INSERT INTO users')) {
            const [user_id, token_hash, token_version, environment, created_at, last_seen_at] = this._params
            users.set(user_id, { user_id, token_hash, token_version, environment, created_at, last_seen_at })
            return { meta: { changes: 1 } }
          }
          if (sql.startsWith('UPDATE users SET token_hash = ?')) {
            const [token_hash, token_version, environment, last_seen_at, user_id] = this._params
            const u = users.get(user_id)
            if (u) {
              u.token_hash = token_hash
              u.token_version = token_version
              u.environment = environment
              u.last_seen_at = last_seen_at
            }
            return { meta: { changes: u ? 1 : 0 } }
          }
          if (sql.startsWith('UPDATE users SET last_seen_at = ?')) {
            const [last_seen_at, user_id] = this._params
            const u = users.get(user_id)
            if (u) u.last_seen_at = last_seen_at
            return { meta: { changes: u ? 1 : 0 } }
          }
          if (sql.startsWith('INSERT OR IGNORE INTO events')) {
            const [user_id, client_event_id, ts_ms, action, signal, feed_title, domain, payload_json, received_at] =
              this._params
            if (client_event_id !== null) {
              const dup = events.find((e) => e.user_id === user_id && e.client_event_id === client_event_id)
              if (dup) return { meta: { changes: 0 } }
            }
            events.push({
              id: nextEventId++,
              user_id,
              client_event_id,
              ts_ms,
              action,
              signal,
              feed_title,
              domain,
              payload_json,
              received_at,
            })
            return { meta: { changes: 1 } }
          }
          if (sql.startsWith('DELETE FROM events WHERE user_id = ?')) {
            const [user_id, _uid2, maxEvents] = this._params
            const keep = new Set(
              events
                .filter((e) => e.user_id === user_id)
                .sort((a, b) => b.id - a.id)
                .slice(0, maxEvents)
                .map((e) => e.id)
            )
            let removed = 0
            for (let i = events.length - 1; i >= 0; i--) {
              if (events[i].user_id === user_id && !keep.has(events[i].id)) {
                events.splice(i, 1)
                removed++
              }
            }
            return { meta: { changes: removed } }
          }
          if (sql.startsWith('INSERT OR IGNORE INTO suggestions')) {
            const [user_id, kind, title, url, site_url, feed_title, reason, topics_json, source_agent, status, created_at, updated_at] =
              this._params
            if (suggestions.some((s) => s.user_id === user_id && s.url === url)) {
              return { meta: { changes: 0 } }
            }
            suggestions.push({
              id: nextSugId++,
              user_id,
              kind,
              title,
              url,
              site_url,
              feed_title,
              reason,
              topics_json,
              source_agent,
              status,
              created_at,
              updated_at,
            })
            return { meta: { changes: 1 } }
          }
          if (sql.startsWith('DELETE FROM suggestions WHERE user_id = ?')) {
            const [user_id, _uid2, maxItems] = this._params
            const keep = new Set(
              suggestions
                .filter((s) => s.user_id === user_id)
                .sort((a, b) => b.id - a.id)
                .slice(0, maxItems)
                .map((s) => s.id)
            )
            let removed = 0
            for (let i = suggestions.length - 1; i >= 0; i--) {
              if (suggestions[i].user_id === user_id && !keep.has(suggestions[i].id)) {
                suggestions.splice(i, 1)
                removed++
              }
            }
            return { meta: { changes: removed } }
          }
          if (sql.startsWith('UPDATE suggestions SET status = ?')) {
            const [status, updated_at, user_id, id] = this._params
            const row = suggestions.find((s) => s.user_id === user_id && s.id === id)
            if (!row) return { meta: { changes: 0 } }
            row.status = status
            row.updated_at = updated_at
            return { meta: { changes: 1 } }
          }
          throw new Error(`Unhandled run() SQL: ${sql}`)
        },
      }
    },
  }
}

function makeEnv(chain, overrides = {}) {
  return {
    DB: createMockD1(),
    PROVISION_SECRET: 'test-provision-secret-32-bytes-long',
    APP_BUNDLE_ID: 'com.example.bleedr',
    IAP_PRODUCT_ID: 'bleedr.pro.mcp',
    MAX_EVENTS_PER_USER: '5',
    ALLOW_XCODE_ENV: 'false',
    CUSTOM_ROOT_CA_SHA256: chain.rootSha256,
    ...overrides,
  }
}

async function req(env, path, { method = 'GET', body, headers = {} } = {}) {
  const init = {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
  }
  const res = await worker.fetch(new Request(`https://mcp.bleedr.test${path}`, init), env)
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {}
  return { status: res.status, headers: res.headers, text, json }
}

const chain = buildTestChain()

test('valid StoreKit 2 JWS provisions deterministic personal MCP URL', async () => {
  const env = makeEnv(chain)
  const jws = signJws(
    {
      originalTransactionId: '100000012345',
      transactionId: '100000012345',
      productId: 'bleedr.pro.mcp',
      bundleId: 'com.example.bleedr',
      environment: 'Production',
    },
    chain
  )

  const h = await req(env, '/healthz')
  assert.equal(h.status, 200)
  assert.equal(h.json.modes.cloud, true)

  const p1 = await req(env, '/v1/provision', { method: 'POST', body: { jws } })
  assert.equal(p1.status, 200)
  assert.equal(p1.json.ok, true)
  assert.match(p1.json.token, /^bdr_/)
  assert.equal(p1.json.mcp_url, `https://mcp.bleedr.test/u/${p1.json.token}/mcp`)
  assert.equal(p1.json.token_version, 1)

  const p2 = await req(env, '/v1/provision', { method: 'POST', body: { jws } })
  assert.equal(p2.status, 200)
  assert.equal(p2.json.token, p1.json.token)
  assert.equal(p2.json.mcp_url, p1.json.mcp_url)
})

test('rejects tampered signature, untrusted root, revoked tx, wrong product/bundle', async () => {
  const env = makeEnv(chain)
  const basePayload = {
    originalTransactionId: '100000099999',
    transactionId: '100000099999',
    productId: 'bleedr.pro.mcp',
    bundleId: 'com.example.bleedr',
    environment: 'Sandbox',
  }

  // Tampered payload
  const valid = signJws(basePayload, chain)
  const [h, , s] = valid.split('.')
  const tampered = `${h}.${b64url(JSON.stringify({ ...basePayload, originalTransactionId: '999999' }))}.${s}`
  assert.equal((await req(env, '/v1/provision', { method: 'POST', body: { jws: tampered } })).status, 401)

  // Untrusted root CA
  const untrusted = signJws(basePayload, chain, { headerOverride: { x5c: chain.untrustedX5c } })
  assert.equal((await req(env, '/v1/provision', { method: 'POST', body: { jws: untrusted } })).status, 401)

  // Revoked transaction
  const revoked = signJws({ ...basePayload, revocationDate: Date.now() }, chain)
  assert.equal((await req(env, '/v1/provision', { method: 'POST', body: { jws: revoked } })).status, 403)

  // Wrong productId
  const wrongProd = signJws({ ...basePayload, productId: 'other.sku' }, chain)
  assert.equal((await req(env, '/v1/provision', { method: 'POST', body: { jws: wrongProd } })).status, 403)

  // Wrong bundleId
  const wrongBundle = signJws({ ...basePayload, bundleId: 'com.evil.app' }, chain)
  assert.equal((await req(env, '/v1/provision', { method: 'POST', body: { jws: wrongBundle } })).status, 403)
})

test('ALLOW_XCODE_ENV gates Xcode StoreKit testing environment', async () => {
  const xcodeJws = signJws(
    {
      originalTransactionId: 'xcode-tx-1',
      productId: 'bleedr.pro.mcp',
      bundleId: 'com.example.bleedr',
      environment: 'Xcode',
    },
    chain,
    { headerOverride: { x5c: [] } }
  )

  const deniedEnv = makeEnv(chain, { ALLOW_XCODE_ENV: 'false' })
  assert.equal((await req(deniedEnv, '/v1/provision', { method: 'POST', body: { jws: xcodeJws } })).status, 403)

  const allowedEnv = makeEnv(chain, { ALLOW_XCODE_ENV: 'true' })
  const res = await req(allowedEnv, '/v1/provision', { method: 'POST', body: { jws: xcodeJws } })
  assert.equal(res.status, 200)
  assert.equal(res.json.ok, true)
})

test('rotate invalidates old token and preserves user events under new token', async () => {
  const env = makeEnv(chain)
  const jws = signJws(
    {
      originalTransactionId: 'tx-rotate-1',
      productId: 'bleedr.pro.mcp',
      bundleId: 'com.example.bleedr',
      environment: 'Production',
    },
    chain
  )

  const p1 = await req(env, '/v1/provision', { method: 'POST', body: { jws } })
  const oldToken = p1.json.token

  const ingest = await req(env, `/u/${oldToken}/events`, {
    method: 'POST',
    body: { id: 1, action: 'save', signal: 3, title: 'Keep Me', url: 'https://a.test/1', feed_title: 'Feed A' },
  })
  assert.equal(ingest.status, 201)

  const rot = await req(env, '/v1/rotate', { method: 'POST', body: { jws } })
  assert.equal(rot.status, 200)
  assert.equal(rot.json.token_version, 2)
  assert.notEqual(rot.json.token, oldToken)

  assert.equal((await req(env, `/u/${oldToken}/events`)).status, 401)

  const after = await req(env, `/u/${rot.json.token}/events`)
  assert.equal(after.status, 200)
  assert.equal(after.json.total, 1)
  assert.equal(after.json.events[0].title, 'Keep Me')
})

test('full MCP lifecycle and strict multi-tenant user isolation', async () => {
  const env = makeEnv(chain)
  const jwsA = signJws(
    { originalTransactionId: 'user-a', productId: 'bleedr.pro.mcp', bundleId: 'com.example.bleedr', environment: 'Production' },
    chain
  )
  const jwsB = signJws(
    { originalTransactionId: 'user-b', productId: 'bleedr.pro.mcp', bundleId: 'com.example.bleedr', environment: 'Production' },
    chain
  )
  const tokA = (await req(env, '/v1/provision', { method: 'POST', body: { jws: jwsA } })).json.token
  const tokB = (await req(env, '/v1/provision', { method: 'POST', body: { jws: jwsB } })).json.token

  // GET returns 405, DELETE returns 204
  assert.equal((await req(env, `/u/${tokA}/mcp`, { method: 'GET' })).status, 405)
  assert.equal((await req(env, `/u/${tokA}/mcp`, { method: 'DELETE' })).status, 204)

  // initialize + notification
  const init = await req(env, `/u/${tokA}/mcp`, {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } },
  })
  assert.equal(init.status, 200)
  assert.equal(init.json.result.serverInfo.name, 'bleedr-mcp')

  const notif = await req(env, `/u/${tokA}/mcp`, {
    method: 'POST',
    body: { jsonrpc: '2.0', method: 'notifications/initialized' },
  })
  assert.equal(notif.status, 202)

  // tools/list
  const list = await req(env, `/u/${tokA}/mcp`, { method: 'POST', body: { jsonrpc: '2.0', id: 2, method: 'tools/list' } })
  assert.equal(list.json.result.tools.length, 7)

  // record_reading_event for User A
  await req(env, `/u/${tokA}/mcp`, {
    method: 'POST',
    body: {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'record_reading_event',
        arguments: {
          event: {
            id: 10,
            action: 'read_and_save',
            signal: 4,
            title: 'User A Article',
            url: 'https://alpha.test/1',
            feed_title: 'Alpha Weekly',
            tags: ['rust'],
            read_pct: 60,
            dwell_ms: 45000,
          },
        },
      },
    },
  })

  await req(env, `/u/${tokA}/mcp`, {
    method: 'POST',
    body: {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'record_reading_event',
        arguments: {
          event: {
            id: 11,
            action: 'skip',
            signal: -1,
            title: 'Noise Post',
            url: 'https://noise.test/2',
            feed_title: 'Noise Daily',
            tags: ['hype'],
          },
        },
      },
    },
  })

  // Filtered get_reading_signals for A
  const sigA = await req(env, `/u/${tokA}/mcp`, {
    method: 'POST',
    body: {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'get_reading_signals', arguments: { min_signal: 2, tag: 'rust' } },
    },
  })
  const parsedSigA = JSON.parse(sigA.json.result.content[0].text)
  assert.equal(parsedSigA.total, 1)
  assert.equal(parsedSigA.events[0].title, 'User A Article')

  // get_feed_stats for A
  const statsA = await req(env, `/u/${tokA}/mcp`, {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'get_feed_stats' } },
  })
  const parsedStats = JSON.parse(statsA.json.result.content[0].text)
  assert.equal(parsedStats.feeds[0].feed, 'Alpha Weekly')
  assert.equal(parsedStats.feeds[0].score, 4)

  // resources/list & resources/read
  const resList = await req(env, `/u/${tokA}/mcp`, { method: 'POST', body: { jsonrpc: '2.0', id: 7, method: 'resources/list' } })
  assert.equal(resList.json.result.resources.length, 2)

  const resRead = await req(env, `/u/${tokA}/mcp`, {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 8, method: 'resources/read', params: { uri: 'bleedr://taste-profile' } },
  })
  assert.match(resRead.json.result.contents[0].text, /Alpha Weekly/)

  // User B must see 0 events
  const statsB = await req(env, `/u/${tokB}/mcp`, {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'get_feed_stats' } },
  })
  assert.equal(JSON.parse(statsB.json.result.content[0].text).total, 0)
})

test('REST /events deduplicates by client_event_id, prunes cap, and serves /profile.md', async () => {
  const env = makeEnv(chain, { MAX_EVENTS_PER_USER: '3' })
  const jws = signJws(
    { originalTransactionId: 'user-prune', productId: 'bleedr.pro.mcp', bundleId: 'com.example.bleedr', environment: 'Production' },
    chain
  )
  const tok = (await req(env, '/v1/provision', { method: 'POST', body: { jws } })).json.token

  const batch = [
    { id: 1, action: 'skip', signal: -1, title: 'One', url: 'https://x.test/1', feed_title: 'F1' },
    { id: 1, action: 'skip', signal: -1, title: 'One Dup', url: 'https://x.test/1', feed_title: 'F1' },
    { id: 2, action: 'read', signal: 2, title: 'Two', url: 'https://x.test/2', feed_title: 'F2', read_pct: 40, dwell_ms: 20000 },
    { id: 3, action: 'save', signal: 3, title: 'Three', url: 'https://x.test/3', feed_title: 'F3' },
    { id: 4, action: 'save', signal: 3, title: 'Four', url: 'https://x.test/4', feed_title: 'F4' },
  ]
  const post = await req(env, `/u/${tok}/events`, { method: 'POST', body: batch })
  assert.equal(post.status, 201)
  assert.equal(post.json.accepted, 4)
  assert.equal(post.json.total, 3)
  assert.ok(env.DB.batchCalls > 0)

  const got = await req(env, `/u/${tok}/events`)
  assert.deepEqual(
    got.json.events.map((e) => e.id),
    [2, 3, 4]
  )

  const md = await req(env, `/u/${tok}/profile.md`)
  assert.equal(md.status, 200)
  assert.match(md.headers.get('content-type'), /text\/markdown/)
  assert.match(md.text, /Total signals: 3/)
  assert.match(md.text, /F4/)
})

test('single-tenant API_TOKEN mode supports Bearer and path token auth', async () => {
  const env = makeEnv(chain, { API_TOKEN: 'single-tenant-secret', PROVISION_SECRET: '' })

  assert.equal((await req(env, '/events')).status, 401)

  const post = await req(env, '/events', {
    method: 'POST',
    headers: { Authorization: 'Bearer single-tenant-secret' },
    body: { id: 42, action: 'save', signal: 3, title: 'Solo Event', url: 'https://solo.test/1', feed_title: 'Solo Feed' },
  })
  assert.equal(post.status, 201)

  const mcp = await req(env, '/u/single-tenant-secret/mcp', {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_feed_stats' } },
  })
  assert.equal(mcp.status, 200)
  assert.equal(JSON.parse(mcp.json.result.content[0].text).total, 1)
})

test('public landing, privacy, and support routes return 200 text/html', async () => {
  const env = makeEnv(chain)
  for (const [path, needle] of [
    ['/', 'Bleedr'],
    ['/privacy', 'Privacy Policy'],
    ['/support', 'Bleedr Support'],
  ]) {
    const res = await req(env, path)
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type'), /text\/html/)
    assert.match(res.text, new RegExp(needle))
    assert.match(res.text, /bleedr-support@drukhal\.dev/)
    if (path === '/') {
      assert.match(res.text, /https:\/\/apps\.apple\.com\/us\/app\/bleedr\/id6852475209/)
      assert.match(res.text, /Download on the App Store/)
    }
  }
})

test('screenshot env vars inject drop-in iOS PNG images on landing page', async () => {
  const baseEnv = makeEnv(chain, { SCREENSHOT_BASE_URL: 'https://cdn.bleedr.test/shots/' })
  const baseRes = await req(baseEnv, '/')
  assert.equal(baseRes.status, 200)
  assert.match(baseRes.text, /<img class="ios-shot" data-slot="deck" src="https:\/\/cdn\.bleedr\.test\/shots\/screen-deck\.png"/)
  assert.match(baseRes.text, /<img class="ios-shot" data-slot="reader" src="https:\/\/cdn\.bleedr\.test\/shots\/screen-reader\.png"/)
  assert.match(baseRes.text, /<img class="ios-shot" data-slot="insights" src="https:\/\/cdn\.bleedr\.test\/shots\/screen-insights\.png"/)
  assert.match(baseRes.text, /<img class="ios-shot" data-slot="settings" src="https:\/\/cdn\.bleedr\.test\/shots\/screen-settings\.png"/)

  const overrideEnv = makeEnv(chain, { SCREENSHOT_DECK_URL: 'https://cdn.bleedr.test/custom-deck.png' })
  const overrideRes = await req(overrideEnv, '/')
  assert.equal(overrideRes.status, 200)
  assert.match(overrideRes.text, /src="https:\/\/cdn\.bleedr\.test\/custom-deck\.png"/)
})

test('taste stats resolve duplicate article events cleanly', async () => {
  const env = makeEnv(chain, { API_TOKEN: 'dedup-tok', MAX_EVENTS_PER_USER: '50' })
  const batch = [
    // skim -> read
    { id: 1, entry_id: 10, action: 'skim', signal: 0, title: 'A', url: 'https://a.test/10', feed_title: 'FA', read_pct: 11, dwell_ms: 5000 },
    { id: 2, entry_id: 10, action: 'read', signal: 2, title: 'A', url: 'https://a.test/10', feed_title: 'FA', read_pct: 27, dwell_ms: 18000 },
    // read -> skip (should preserve read)
    { id: 3, entry_id: 20, action: 'read', signal: 2, title: 'B', url: 'https://b.test/20', feed_title: 'FB', read_pct: 40, dwell_ms: 25000 },
    { id: 4, entry_id: 20, action: 'skip', signal: -1, title: 'B', url: 'https://b.test/20', feed_title: 'FB', read_pct: 0, dwell_ms: 500 },
    // read -> save (should upgrade to read_and_save +4)
    { id: 5, entry_id: 30, action: 'read', signal: 2, title: 'C', url: 'https://c.test/30', feed_title: 'FC', read_pct: 55, dwell_ms: 30000 },
    { id: 6, entry_id: 30, action: 'save', signal: 3, title: 'C', url: 'https://c.test/30', feed_title: 'FC', read_pct: 0, dwell_ms: 800 },
    // skip -> undo -> save
    { id: 7, entry_id: 40, action: 'skip', signal: -1, title: 'D', url: 'https://d.test/40', feed_title: 'FD' },
    { id: 8, entry_id: 40, action: 'undo', signal: 0, title: 'D', url: 'https://d.test/40', feed_title: 'FD' },
    { id: 9, entry_id: 40, action: 'save', signal: 3, title: 'D', url: 'https://d.test/40', feed_title: 'FD' },
  ]
  const post = await req(env, '/events', {
    method: 'POST',
    headers: { Authorization: 'Bearer dedup-tok' },
    body: batch,
  })
  assert.equal(post.status, 201)

  const statsRes = await req(env, '/mcp', {
    method: 'POST',
    headers: { Authorization: 'Bearer dedup-tok' },
    body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_feed_stats' } },
  })
  const stats = JSON.parse(statsRes.json.result.content[0].text)
  assert.equal(stats.total, 4)
  assert.equal(stats.skimmed, 0)
  assert.equal(stats.skipped, 0)
  assert.equal(stats.read, 3)
  assert.equal(stats.saved, 2)
  const fc = stats.feeds.find((f) => f.feed === 'FC')
  assert.equal(fc.score, 4)
  assert.equal(fc.avgReadPct, 55)

  const md = await req(env, '/profile.md', { headers: { Authorization: 'Bearer dedup-tok' } })
  assert.match(md.text, /Total signals: 4/)
  assert.match(md.text, /Skimmed \(<25%\): 0/)
})

test('catalog.json serves curated feeds publicly with cache headers', async () => {
  const env = makeEnv(chain)
  const res = await req(env, '/catalog.json')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('cache-control'), /max-age=86400/)
  assert.equal(res.json.ok, true)
  assert.ok(res.json.feeds.length >= 30)
  assert.ok(res.json.feeds.some((f) => f.domain === 'jvns.ca'))
})

test('two-way MCP discovery tools (suggest_feeds, suggest_articles, get_discovery_feedback) and tenant isolation', async () => {
  const env = makeEnv(chain)
  const jwsA = signJws(
    { originalTransactionId: 'disc-a', productId: 'bleedr.pro.mcp', bundleId: 'com.example.bleedr', environment: 'Production' },
    chain
  )
  const jwsB = signJws(
    { originalTransactionId: 'disc-b', productId: 'bleedr.pro.mcp', bundleId: 'com.example.bleedr', environment: 'Production' },
    chain
  )
  const tokA = (await req(env, '/v1/provision', { method: 'POST', body: { jws: jwsA } })).json.token
  const tokB = (await req(env, '/v1/provision', { method: 'POST', body: { jws: jwsB } })).json.token

  const sf = await req(env, `/u/${tokA}/mcp`, {
    method: 'POST',
    body: {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'suggest_feeds',
        arguments: {
          source_agent: 'Claude',
          feeds: [{ title: 'Cool Sys Blog', url: 'https://coolsys.test/rss.xml', reason: 'Matches #systems', topics: ['systems'] }],
        },
      },
    },
  })
  assert.equal(JSON.parse(sf.json.result.content[0].text).added, 1)

  const sa = await req(env, `/u/${tokA}/mcp`, {
    method: 'POST',
    body: {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'suggest_articles',
        arguments: {
          source_agent: 'Cursor',
          articles: [{ title: 'Great Post', url: 'https://coolsys.test/post-1', feed_title: 'Cool Sys Blog', reason: 'Deep dive' }],
        },
      },
    },
  })
  assert.equal(JSON.parse(sa.json.result.content[0].text).added, 1)
  assert.ok(env.DB.batchCalls > 0)

  // Client fetches pending suggestions
  const pendingA = await req(env, `/u/${tokA}/suggestions`)
  assert.equal(pendingA.status, 200)
  assert.equal(pendingA.json.suggestions.length, 2)
  const feedId = pendingA.json.suggestions.find((s) => s.kind === 'feed').id

  // Tenant B sees zero suggestions
  const pendingB = await req(env, `/u/${tokB}/suggestions`)
  assert.equal(pendingB.json.suggestions.length, 0)

  // Client submits feedback
  const fb = await req(env, `/u/${tokA}/suggestions/${feedId}/feedback`, {
    method: 'POST',
    body: { status: 'subscribed' },
  })
  assert.equal(fb.status, 200)
  assert.equal(fb.json.status, 'subscribed')

  // Agent queries feedback
  const gf = await req(env, `/u/${tokA}/mcp`, {
    method: 'POST',
    body: {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'get_discovery_feedback', arguments: { status: 'subscribed' } },
    },
  })
  const parsed = JSON.parse(gf.json.result.content[0].text)
  assert.equal(parsed.total, 1)
  assert.equal(parsed.suggestions[0].url, 'https://coolsys.test/rss.xml')
})

test('Bearer auth on /mcp matches /u/<token>/mcp parity, enforces 401, and handles rotation', async () => {
  const env = makeEnv(chain, { API_TOKEN: 'owner-only-secret' })
  const jws = signJws(
    { originalTransactionId: 'bearer-user-1', productId: 'bleedr.pro.mcp', bundleId: 'com.example.bleedr', environment: 'Production' },
    chain
  )
  const prov = await req(env, '/v1/provision', { method: 'POST', body: { jws } })
  const token = prov.json.token
  assert.match(token, /^bdr_/)

  // Seed user data via the existing path route
  await req(env, `/u/${token}/events`, {
    method: 'POST',
    body: { id: 101, action: 'read_and_save', signal: 4, title: 'Kernel Essay', url: 'https://sys.test/k', feed_title: 'Sys Weekly', tags: ['kernel'], read_pct: 80, dwell_ms: 60000 },
  })

  // Helpers
  assert.equal(extractBearerToken(`Bearer ${token}`), token)
  assert.equal(extractBearerToken(`bearer   ${token}`), token)
  assert.equal(extractBearerToken('Basic abc'), '')
  assert.equal(extractBearerToken('Bearer'), '')
  assert.equal(extractBearerToken('Bearer a b'), '')
  assert.equal(redactPath(`/u/${token}/mcp`), '/u/[REDACTED]/mcp')
  assert.equal(redactPath('/mcp'), '/mcp')

  // Missing, malformed, or bad Bearer tokens must return 401 with WWW-Authenticate: Bearer
  for (const headers of [
    {},
    { Authorization: 'Basic dXNlcjpwYXNz' },
    { Authorization: 'Bearer' },
    { Authorization: 'Bearer one two' },
    { Authorization: 'Bearer bdr_unknown_token_123' },
  ]) {
    const r = await req(env, '/mcp', {
      method: 'POST',
      headers,
      body: { jsonrpc: '2.0', id: 1, method: 'initialize' },
    })
    assert.equal(r.status, 401)
    assert.equal(r.headers.get('www-authenticate'), 'Bearer')
    assert.equal(r.json.ok, false)
    assert.equal(r.json.error, 'Unauthorized')
  }

  // initialize + tools/list parity (including lowercase bearer and trailing slash /mcp/)
  const initBearer = await req(env, '/mcp', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } },
  })
  const initPath = await req(env, `/u/${token}/mcp`, {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } },
  })
  assert.equal(initBearer.status, 200)
  assert.deepEqual(initBearer.json, initPath.json)

  const toolsBearer = await req(env, '/mcp/', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}` },
    body: { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  })
  const toolsPath = await req(env, `/u/${token}/mcp`, {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  })
  assert.equal(toolsBearer.status, 200)
  assert.equal(toolsBearer.json.result.tools.length, 7)
  assert.deepEqual(toolsBearer.json, toolsPath.json)

  // get_feed_stats + get_taste_profile parity (returns this user's real data, not empty/owner)
  const statsBearer = await req(env, '/mcp', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_feed_stats' } },
  })
  const statsPath = await req(env, `/u/${token}/mcp`, {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_feed_stats' } },
  })
  assert.deepEqual(statsBearer.json, statsPath.json)
  const parsedStats = JSON.parse(statsBearer.json.result.content[0].text)
  assert.equal(parsedStats.total, 1)
  assert.equal(parsedStats.feeds[0].feed, 'Sys Weekly')
  assert.equal(parsedStats.feeds[0].score, 4)

  const profBearer = await req(env, '/mcp', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'get_taste_profile' } },
  })
  assert.equal(profBearer.status, 200)
  assert.match(profBearer.json.result.content[0].text, /Sys Weekly/)
  assert.match(profBearer.json.result.content[0].text, /Kernel Essay/)

  // Rotating token revokes old Bearer token and enables new Bearer token immediately
  const rot = await req(env, '/v1/rotate', { method: 'POST', body: { jws } })
  const newToken = rot.json.token
  const revoked = await req(env, '/mcp', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'get_feed_stats' } },
  })
  assert.equal(revoked.status, 401)
  assert.equal(revoked.headers.get('www-authenticate'), 'Bearer')

  const rotatedOk = await req(env, '/mcp', {
    method: 'POST',
    headers: { Authorization: `Bearer ${newToken}` },
    body: { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'get_feed_stats' } },
  })
  assert.equal(rotatedOk.status, 200)
  assert.equal(JSON.parse(rotatedOk.json.result.content[0].text).total, 1)
})
