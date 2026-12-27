import { APPLE_ROOT_CA_G3_SHA256, JwsVerificationError, sha256Hex, verifyStoreKitJws } from './apple-jws.js'
import { landingHtml, privacyHtml, supportHtml } from './pages.js'
import { computeStats, generateProfile, MCP_RESOURCES, MCP_TOOLS, mcpToolResult } from './taste.js'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept, Mcp-Session-Id',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  })
}

function bytesToBase64Url(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function constantTimeEqual(a, b) {
  const enc = new TextEncoder()
  const ab = enc.encode(String(a))
  const bb = enc.encode(String(b))
  if (ab.length !== bb.length) return false
  let diff = 0
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i]
  return diff === 0
}

export async function deriveToken(secret, userId, version) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`${userId}:v${version}`))
  return `bdr_${bytesToBase64Url(new Uint8Array(mac)).slice(0, 32)}`
}

async function resolveAuth(request, pathname, env) {
  let token = ''
  let subpath = pathname

  if (pathname.startsWith('/u/')) {
    const rest = pathname.slice(3)
    const slash = rest.indexOf('/')
    if (slash === -1) return { error: jsonResponse({ ok: false, error: 'Not found' }, 404) }
    token = decodeURIComponent(rest.slice(0, slash)).trim()
    subpath = rest.slice(slash)
  } else {
    const header = request.headers.get('Authorization') ?? ''
    if (header.startsWith('Bearer ')) {
      token = header.slice(7).trim()
    }
  }

  if (!token) return { error: jsonResponse({ ok: false, error: 'Unauthorized' }, 401) }

  if (env.API_TOKEN && constantTimeEqual(token, String(env.API_TOKEN).trim())) {
    return { userId: 'owner', subpath }
  }

  if (!env.DB) return { error: jsonResponse({ ok: false, error: 'Database not configured' }, 503) }

  const tokenHash = await sha256Hex(token)
  const row = await env.DB.prepare('SELECT user_id FROM users WHERE token_hash = ?').bind(tokenHash).first()
  if (!row || !row.user_id) {
    return { error: jsonResponse({ ok: false, error: 'Unauthorized' }, 401) }
  }

  return { userId: String(row.user_id), subpath }
}

function getMaxEvents(env) {
  const n = Number(env.MAX_EVENTS_PER_USER ?? 2000)
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 2000
}

async function countUserEvents(db, userId) {
  const row = await db.prepare('SELECT COUNT(*) AS cnt FROM events WHERE user_id = ?').bind(userId).first()
  return Number(row?.cnt ?? 0)
}

async function insertEvents(db, userId, batch, maxEvents) {
  const receivedAt = new Date().toISOString()
  let accepted = 0

  for (const item of batch) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const enriched = { ...item, received_at: receivedAt }
    const rawId = Number(item.id)
    const clientEventId = Number.isFinite(rawId) && rawId > 0 ? Math.floor(rawId) : null
    const rawTs = Number(item.timestamp_ms)
    const tsMs = Number.isFinite(rawTs) && rawTs > 0 ? Math.floor(rawTs) : Date.now()
    const action = String(item.action ?? '').trim()
    const signal = Number.isFinite(Number(item.signal)) ? Math.round(Number(item.signal)) : 0
    const feedTitle = String(item.feed_title ?? '').trim()
    const domain = String(item.domain ?? '').trim()
    const payloadJson = JSON.stringify(enriched)

    const result = await db
      .prepare(
        'INSERT OR IGNORE INTO events (user_id, client_event_id, ts_ms, action, signal, feed_title, domain, payload_json, received_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(userId, clientEventId, tsMs, action, signal, feedTitle, domain, payloadJson, receivedAt)
      .run()

    const changes = Number(result?.meta?.changes ?? 0)
    if (changes > 0) accepted++
  }

  await db
    .prepare(
      'DELETE FROM events WHERE user_id = ? AND id NOT IN (SELECT id FROM events WHERE user_id = ? ORDER BY id DESC LIMIT ?)'
    )
    .bind(userId, userId, maxEvents)
    .run()

  await db
    .prepare('UPDATE users SET last_seen_at = ? WHERE user_id = ?')
    .bind(receivedAt, userId)
    .run()

  const total = await countUserEvents(db, userId)
  return { accepted, total }
}

async function loadUserEvents(db, userId, limit = 2000) {
  const safeLimit = Math.min(Math.max(Math.floor(Number(limit) || 2000), 1), 2000)
  const result = await db
    .prepare(
      'SELECT payload_json FROM (SELECT id, payload_json FROM events WHERE user_id = ? ORDER BY id DESC LIMIT ?) ORDER BY id ASC'
    )
    .bind(userId, safeLimit)
    .all()

  const rows = Array.isArray(result?.results) ? result.results : []
  const events = []
  for (const row of rows) {
    try {
      events.push(JSON.parse(row.payload_json))
    } catch {}
  }
  return events
}

async function callMcpTool(db, userId, name, args, maxEvents) {
  if (name === 'record_reading_event') {
    const rawEvent = args?.event && typeof args.event === 'object' ? args.event : args
    const { accepted, total } = await insertEvents(db, userId, [rawEvent], maxEvents)
    if (accepted === 0 && (!rawEvent || typeof rawEvent !== 'object' || Array.isArray(rawEvent))) {
      return mcpToolResult('No valid event object provided', true)
    }
    return mcpToolResult({ ok: true, accepted, total })
  }
  if (name === 'get_taste_profile') {
    const events = await loadUserEvents(db, userId, maxEvents)
    return mcpToolResult(generateProfile(events))
  }
  if (name === 'get_reading_signals') {
    let events = await loadUserEvents(db, userId, maxEvents)
    if (args?.action) events = events.filter((e) => e.action === args.action)
    if (args?.min_signal !== undefined && args?.min_signal !== null) {
      events = events.filter((e) => Number(e.signal ?? 0) >= Number(args.min_signal))
    }
    if (args?.max_signal !== undefined && args?.max_signal !== null) {
      events = events.filter((e) => Number(e.signal ?? 0) <= Number(args.max_signal))
    }
    if (args?.feed) {
      const needle = String(args.feed).toLowerCase()
      events = events.filter((e) =>
        `${e.feed_title ?? ''} ${e.domain ?? ''}`.toLowerCase().includes(needle)
      )
    }
    if (args?.tag) {
      const needle = String(args.tag).toLowerCase()
      events = events.filter((e) => Array.isArray(e.tags) && e.tags.some((t) => String(t).toLowerCase() === needle))
    }
    const limit = Math.min(Math.max(Number(args?.limit ?? 30), 1), 500)
    return mcpToolResult({ total: events.length, events: events.slice(-limit).reverse() })
  }
  if (name === 'get_feed_stats') {
    const events = await loadUserEvents(db, userId, maxEvents)
    return mcpToolResult(computeStats(events))
  }
  return null
}

async function handleJsonRpc(msg, db, userId, maxEvents) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return { jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32600, message: 'Invalid Request' } }
  }
  const hasId = Object.prototype.hasOwnProperty.call(msg, 'id')
  const { id, method, params } = msg
  if (!hasId) return null

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params?.protocolVersion ?? '2025-03-26',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'bleedr-mcp', version: '1.0.0' },
      },
    }
  }
  if (method === 'ping') return { jsonrpc: '2.0', id, result: {} }
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } }
  if (method === 'tools/call') {
    const toolName = params?.name
    const result = await callMcpTool(db, userId, toolName, params?.arguments ?? {}, maxEvents)
    if (!result) {
      return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool: ${toolName}` } }
    }
    return { jsonrpc: '2.0', id, result }
  }
  if (method === 'resources/list') return { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } }
  if (method === 'resources/read') {
    const uri = params?.uri
    if (uri === 'bleedr://taste-profile') {
      const events = await loadUserEvents(db, userId, maxEvents)
      return {
        jsonrpc: '2.0',
        id,
        result: { contents: [{ uri, mimeType: 'text/markdown', text: generateProfile(events) }] },
      }
    }
    if (uri === 'bleedr://recent-events') {
      const events = (await loadUserEvents(db, userId, 100)).reverse()
      return {
        jsonrpc: '2.0',
        id,
        result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(events, null, 2) }] },
      }
    }
    return { jsonrpc: '2.0', id, error: { code: -32002, message: `Resource not found: ${uri}` } }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } }
}

async function handleProvisionOrRotate(request, env, rotate) {
  if (!env.PROVISION_SECRET) {
    return jsonResponse({ ok: false, error: 'Cloud provisioning is not configured on this worker.' }, 503)
  }
  if (!env.DB) {
    return jsonResponse({ ok: false, error: 'Database not configured.' }, 503)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400)
  }

  const jws = typeof body?.jws === 'string' ? body.jws : ''
  if (!jws.trim()) {
    return jsonResponse({ ok: false, error: 'Missing StoreKit JWS' }, 400)
  }

  let claims
  try {
    claims = await verifyStoreKitJws(jws, {
      bundleId: env.APP_BUNDLE_ID ?? '',
      productId: env.IAP_PRODUCT_ID || 'bleedr.pro.mcp',
      allowXcode: String(env.ALLOW_XCODE_ENV ?? 'false') === 'true',
      rootSha256: env.CUSTOM_ROOT_CA_SHA256 || APPLE_ROOT_CA_G3_SHA256,
    })
  } catch (err) {
    if (err instanceof JwsVerificationError) {
      return jsonResponse({ ok: false, error: err.message }, err.status)
    }
    return jsonResponse({ ok: false, error: 'StoreKit verification failed' }, 401)
  }

  const userId = claims.originalTransactionId
  const nowIso = new Date().toISOString()
  const existing = await env.DB.prepare(
    'SELECT user_id, token_version, created_at FROM users WHERE user_id = ?'
  )
    .bind(userId)
    .first()

  const tokenVersion = rotate
    ? Number(existing?.token_version ?? 0) + 1
    : Number(existing?.token_version ?? 1)
  const createdAt = existing?.created_at ? String(existing.created_at) : nowIso

  const token = await deriveToken(String(env.PROVISION_SECRET), userId, tokenVersion)
  const tokenHash = await sha256Hex(token)

  if (existing) {
    await env.DB.prepare(
      'UPDATE users SET token_hash = ?, token_version = ?, environment = ?, last_seen_at = ? WHERE user_id = ?'
    )
      .bind(tokenHash, tokenVersion, claims.environment, nowIso, userId)
      .run()
  } else {
    await env.DB.prepare(
      'INSERT INTO users (user_id, token_hash, token_version, environment, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
      .bind(userId, tokenHash, tokenVersion, claims.environment, createdAt, nowIso)
      .run()
  }

  const origin = env.PUBLIC_BASE_URL
    ? String(env.PUBLIC_BASE_URL).replace(/\/+$/, '')
    : new URL(request.url).origin
  const mcpUrl = `${origin}/u/${token}/mcp`
  const profileUrl = `${origin}/u/${token}/profile.md`

  return jsonResponse({
    ok: true,
    mcp_url: mcpUrl,
    bearer_mcp_url: `${origin}/mcp`,
    token,
    profile_url: profileUrl,
    token_version: tokenVersion,
    claude_config: { mcpServers: { bleedr: { url: mcpUrl } } },
  })
}

function resolveScreenshots(env) {
  const base = env.SCREENSHOT_BASE_URL ? String(env.SCREENSHOT_BASE_URL).replace(/\/+$/, '') : ''
  return {
    deck: env.SCREENSHOT_DECK_URL || (base ? `${base}/screen-deck.png` : ''),
    reader: env.SCREENSHOT_READER_URL || (base ? `${base}/screen-reader.png` : ''),
    insights: env.SCREENSHOT_INSIGHTS_URL || (base ? `${base}/screen-insights.png` : ''),
    settings: env.SCREENSHOT_SETTINGS_URL || (base ? `${base}/screen-settings.png` : ''),
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }

    const url = new URL(request.url)
    const pathname = url.pathname

    if ((pathname === '/' || pathname === '/index.html') && request.method === 'GET') {
      return new Response(landingHtml(resolveScreenshots(env)), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    }

    if ((pathname === '/privacy' || pathname === '/privacy/') && request.method === 'GET') {
      return new Response(privacyHtml(), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    }

    if ((pathname === '/support' || pathname === '/support/') && request.method === 'GET') {
      return new Response(supportHtml(), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    }

    if ((pathname === '/health' || pathname === '/healthz') && request.method === 'GET') {
      return jsonResponse({
        ok: true,
        service: 'bleedr-mcp',
        modes: {
          cloud: Boolean(env.PROVISION_SECRET),
          single_tenant: Boolean(env.API_TOKEN),
        },
      })
    }

    if (pathname === '/v1/provision' && request.method === 'POST') {
      return handleProvisionOrRotate(request, env, false)
    }

    if (pathname === '/v1/rotate' && request.method === 'POST') {
      return handleProvisionOrRotate(request, env, true)
    }

    const auth = await resolveAuth(request, pathname, env)
    if (auth.error) return auth.error
    const { userId, subpath } = auth
    const maxEvents = getMaxEvents(env)

    if (subpath === '/mcp') {
      if (request.method === 'GET') {
        return new Response(null, {
          status: 405,
          headers: { Allow: 'POST, DELETE, OPTIONS', ...CORS_HEADERS },
        })
      }
      if (request.method === 'DELETE') {
        return new Response(null, { status: 204, headers: CORS_HEADERS })
      }
      if (request.method === 'POST') {
        try {
          const payload = await request.json()
          if (Array.isArray(payload)) {
            const replies = []
            for (const msg of payload) {
              const reply = await handleJsonRpc(msg, env.DB, userId, maxEvents)
              if (reply) replies.push(reply)
            }
            if (replies.length === 0) return new Response(null, { status: 202, headers: CORS_HEADERS })
            return jsonResponse(replies)
          }
          const reply = await handleJsonRpc(payload, env.DB, userId, maxEvents)
          if (!reply) return new Response(null, { status: 202, headers: CORS_HEADERS })
          return jsonResponse(reply)
        } catch (err) {
          return jsonResponse(
            {
              jsonrpc: '2.0',
              id: null,
              error: { code: -32700, message: err instanceof Error ? err.message : 'Parse error' },
            },
            400
          )
        }
      }
    }

    if (subpath === '/profile.md' && request.method === 'GET') {
      const events = await loadUserEvents(env.DB, userId, maxEvents)
      return new Response(generateProfile(events), {
        status: 200,
        headers: { 'Content-Type': 'text/markdown; charset=utf-8', ...CORS_HEADERS },
      })
    }

    if (subpath === '/events' && request.method === 'GET') {
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 50), 1), 1000)
      const total = await countUserEvents(env.DB, userId)
      const events = await loadUserEvents(env.DB, userId, limit)
      return jsonResponse({ total, events })
    }

    if (subpath === '/events' && request.method === 'POST') {
      try {
        const parsedBody = await request.json()
        const batch = Array.isArray(parsedBody) ? parsedBody : [parsedBody]
        const valid = batch.filter((item) => item && typeof item === 'object' && !Array.isArray(item))
        if (valid.length === 0) {
          return jsonResponse({ ok: false, error: 'No valid events provided' }, 400)
        }
        const { accepted, total } = await insertEvents(env.DB, userId, valid, maxEvents)
        return jsonResponse({ ok: true, accepted, total }, 201)
      } catch (err) {
        return jsonResponse({ ok: false, error: err instanceof Error ? err.message : 'Invalid JSON' }, 400)
      }
    }

    return jsonResponse({ ok: false, error: 'Not found' }, 404)
  },
}
