import { createServer } from 'node:http'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const PORT = Number(process.env.PORT ?? 8787)
const HOST = process.env.HOST ?? '0.0.0.0'
const DATA_DIR = resolve(process.env.DATA_DIR ?? './data')
const TOKEN = (process.env.SWIPESS_COLLECTOR_TOKEN ?? '').trim()

const EVENTS_FILE = join(DATA_DIR, 'usage.jsonl')
const PROFILE_FILE = join(DATA_DIR, 'taste_profile.md')

mkdirSync(DATA_DIR, { recursive: true })

function readEvents() {
  if (!existsSync(EVENTS_FILE)) return []
  const raw = readFileSync(EVENTS_FILE, 'utf8')
  const events = []
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      events.push(JSON.parse(trimmed))
    } catch {}
  }
  return events
}

function formatDuration(ms) {
  if (!ms || ms <= 0) return '0s'
  const secs = Math.round(ms / 1000)
  if (secs < 60) return `${secs}s`
  return `${Math.floor(secs / 60)}m ${secs % 60}s`
}

function isSaveAction(action) {
  return action === 'save' || action === 'read_and_save' || action === 'swipe_right' || action === 'reader_save'
}

function isReadAction(action) {
  return action === 'read' || action === 'read_and_save'
}

function isSkipAction(action) {
  return action === 'skip' || action === 'swipe_left'
}

function computeStats(events) {
  let saved = 0
  let read = 0
  let skipped = 0
  let skimmed = 0
  const feeds = new Map()
  const tags = new Map()

  for (const ev of events) {
    const sig = Number(ev.signal ?? 0)
    const feedName = String(ev.feed_title || ev.domain || 'Unknown Feed').trim()
    const f = feeds.get(feedName) ?? { feed: feedName, liked: 0, read: 0, skipped: 0, skimmed: 0, readMs: 0, readPctSum: 0, readCount: 0, score: 0 }
    f.score += sig
    if (isSaveAction(ev.action)) {
      saved++
      f.liked++
    }
    if (isReadAction(ev.action)) {
      read++
      f.read++
      f.readMs += Number(ev.dwell_ms ?? 0)
      f.readPctSum += Number(ev.read_pct ?? 0)
      f.readCount++
    } else if (isSkipAction(ev.action)) {
      skipped++
      f.skipped++
    } else if (ev.action === 'skim') {
      skimmed++
      f.skimmed++
    }
    feeds.set(feedName, f)

    if (sig !== 0 && Array.isArray(ev.tags)) {
      for (const rawTag of ev.tags) {
        const t = String(rawTag).trim()
        if (!t) continue
        tags.set(t, (tags.get(t) ?? 0) + sig)
      }
    }
  }

  const feedList = [...feeds.values()]
    .map((f) => ({
      ...f,
      avgReadMs: f.readCount > 0 ? Math.round(f.readMs / f.readCount) : 0,
      avgReadPct: f.readCount > 0 ? Math.round(f.readPctSum / f.readCount) : 0,
    }))
    .sort((a, b) => b.score - a.score || b.liked - a.liked)
  const tagList = [...tags.entries()]
    .map(([tag, score]) => ({ tag, score }))
    .sort((a, b) => b.score - a.score)
  return { total: events.length, saved, read, skipped, skimmed, feeds: feedList, tags: tagList }
}

function generateProfile(events) {
  const { saved, read, skipped, skimmed, feeds: feedList, tags: tagList } = computeStats(events)
  const triaged = saved + read + skipped
  const engagePct = triaged > 0 ? Math.round(((saved + read) * 100) / triaged) : 0

  const lines = [
    '# Reading Taste Profile (Swipess)',
    '',
    `Updated: ${new Date().toISOString()}`,
    '',
    '## Summary',
    `- Total signals: ${events.length}`,
    `- Saved to Karakeep: ${saved}`,
    `- Actually read (>=25%): ${read}`,
    `- Skipped: ${skipped}`,
    `- Skimmed (<25%): ${skimmed}`,
    `- Engagement rate (saved/read): ${engagePct}%`,
    '',
    '## Preferred Feeds',
  ]

  const likedFeeds = feedList.filter((f) => f.score > 0)
  if (likedFeeds.length === 0) {
    lines.push('- None yet.')
  } else {
    for (const f of likedFeeds.slice(0, 15)) {
      const avg = f.readCount > 0 ? ` · avg ${f.avgReadPct}% (${formatDuration(f.avgReadMs)})` : ''
      lines.push(`- **${f.feed}** (score +${f.score}: ${f.liked} saved, ${f.read} read, ${f.skipped} skipped${avg})`)
    }
  }

  lines.push('', '## Frequently Skipped Feeds')
  const skippedFeeds = feedList.filter((f) => f.score < 0).sort((a, b) => a.score - b.score)
  if (skippedFeeds.length === 0) {
    lines.push('- None yet.')
  } else {
    for (const f of skippedFeeds.slice(0, 15)) {
      lines.push(`- **${f.feed}** (score ${f.score}: ${f.skipped} skipped, ${f.read} read, ${f.liked} saved)`)
    }
  }

  if (tagList.length > 0) {
    lines.push('', '## Topic Signals')
    for (const { tag, score } of tagList.slice(0, 24)) {
      lines.push(`- #${tag}: ${score > 0 ? `+${score}` : score}`)
    }
  }

  lines.push('', '## Recent High-Interest Articles')
  const hi = [...events].reverse().filter((e) => Number(e.signal ?? 0) >= 2).slice(0, 15)
  if (hi.length === 0) {
    lines.push('- None yet.')
  } else {
    for (const e of hi) {
      const pct = Number(e.read_pct ?? 0)
      const pctStr = pct > 0 ? ` · ${pct}%` : ''
      const dur = pct > 0 && Number(e.dwell_ms) > 0 ? ` (${formatDuration(Number(e.dwell_ms))})` : ''
      lines.push(`- [${e.title || e.url}](${e.url}) — *${e.feed_title || e.domain || ''}*${pctStr}${dur}`)
    }
  }

  lines.push('', '## Recent Skipped Headlines')
  const lo = [...events].reverse().filter((e) => isSkipAction(e.action)).slice(0, 15)
  if (lo.length === 0) {
    lines.push('- None yet.')
  } else {
    for (const e of lo) {
      lines.push(`- ${e.title || e.url} — *${e.feed_title || e.domain || ''}*`)
    }
  }

  lines.push(
    '',
    '## Query with DuckDB',
    '```sql',
    'SELECT feed_title, SUM(signal) AS score, COUNT(*) AS events',
    `FROM read_json_auto('${EVENTS_FILE}')`,
    'GROUP BY feed_title ORDER BY score DESC;',
    '```',
    ''
  )

  return lines.join('\n')
}

function appendEvents(batch) {
  const receivedAt = new Date().toISOString()
  const lines = batch
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .map((item) => JSON.stringify({ ...item, received_at: receivedAt }))
  if (lines.length === 0) return { accepted: 0, total: readEvents().length }
  appendFileSync(EVENTS_FILE, `${lines.join('\n')}\n`, 'utf8')
  const all = readEvents()
  writeFileSync(PROFILE_FILE, generateProfile(all), 'utf8')
  return { accepted: lines.length, total: all.length }
}

const MCP_TOOLS = [
  {
    name: 'record_reading_event',
    description: 'Record a swipe, open, read, or save reading event from Swipess into the reading taste log (usage.jsonl + taste_profile.md).',
    inputSchema: {
      type: 'object',
      properties: {
        event: {
          type: 'object',
          description: 'Full UsageEvent JSON object from Swipess.',
        },
        action: { type: 'string', description: 'e.g. skip, skim, read (>=25%), save, read_and_save, open_browser, share, undo' },
        signal: { type: 'number', description: 'Preference weight (-1 skip, 0 skim/undo, +2 read/share/browser, +3 save, +4 read_and_save)' },
        entry_id: { type: 'number' },
        title: { type: 'string' },
        url: { type: 'string' },
        domain: { type: 'string' },
        feed_id: { type: 'number' },
        feed_title: { type: 'string' },
        author: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        reading_time: { type: 'number' },
        dwell_ms: { type: 'number' },
        read_pct: { type: 'number', description: 'Estimated percentage read (0-100); >=25 counts as read' },
        timestamp_ms: { type: 'number' },
      },
    },
  },
  {
    name: 'get_taste_profile',
    description: 'Return the live Markdown Reading Taste Profile summarizing preferred feeds, frequently skipped feeds, topic signals, recent high-interest articles, and dismissed headlines.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_reading_signals',
    description: 'Query logged Swipess reading/swipe events with optional filters.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', description: 'Filter by exact action name' },
        min_signal: { type: 'number', description: 'Minimum signal value (e.g. 2 for saved/high-interest)' },
        max_signal: { type: 'number', description: 'Maximum signal value (e.g. -1 for dismissed/skipped)' },
        feed: { type: 'string', description: 'Case-insensitive substring match on feed_title or domain' },
        tag: { type: 'string', description: 'Case-insensitive exact tag match' },
        limit: { type: 'number', description: 'Max number of recent events to return (default 30, max 500)' },
      },
    },
  },
  {
    name: 'get_feed_stats',
    description: 'Return ranked feed and topic/tag affinity statistics computed from all logged Swipess events.',
    inputSchema: { type: 'object', properties: {} },
  },
]

const MCP_RESOURCES = [
  {
    uri: 'swipess://taste-profile',
    name: 'Reading Taste Profile',
    description: 'Live Markdown summary of liked/disliked RSS feeds, topics, and articles.',
    mimeType: 'text/markdown',
  },
  {
    uri: 'swipess://recent-events',
    name: 'Recent Reading Signals',
    description: 'Latest 100 raw Swipess reading/swipe events as JSON.',
    mimeType: 'application/json',
  },
]

function mcpToolResult(data, isError = false) {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2)
  return isError ? { content: [{ type: 'text', text }], isError: true } : { content: [{ type: 'text', text }] }
}

function callMcpTool(name, args = {}) {
  if (name === 'record_reading_event') {
    const rawEvent = args.event && typeof args.event === 'object' ? args.event : args
    const { accepted, total } = appendEvents([rawEvent])
    if (accepted === 0) return mcpToolResult('No valid event object provided', true)
    return mcpToolResult({ ok: true, accepted, total })
  }
  if (name === 'get_taste_profile') {
    return mcpToolResult(generateProfile(readEvents()))
  }
  if (name === 'get_reading_signals') {
    let events = readEvents()
    if (args.action) events = events.filter((e) => e.action === args.action)
    if (args.min_signal !== undefined && args.min_signal !== null) {
      events = events.filter((e) => Number(e.signal ?? 0) >= Number(args.min_signal))
    }
    if (args.max_signal !== undefined && args.max_signal !== null) {
      events = events.filter((e) => Number(e.signal ?? 0) <= Number(args.max_signal))
    }
    if (args.feed) {
      const needle = String(args.feed).toLowerCase()
      events = events.filter((e) =>
        `${e.feed_title ?? ''} ${e.domain ?? ''}`.toLowerCase().includes(needle)
      )
    }
    if (args.tag) {
      const needle = String(args.tag).toLowerCase()
      events = events.filter((e) => Array.isArray(e.tags) && e.tags.some((t) => String(t).toLowerCase() === needle))
    }
    const limit = Math.min(Math.max(Number(args.limit ?? 30), 1), 500)
    return mcpToolResult({ total: events.length, events: events.slice(-limit).reverse() })
  }
  if (name === 'get_feed_stats') {
    return mcpToolResult(computeStats(readEvents()))
  }
  return null
}

function handleJsonRpc(msg) {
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
        serverInfo: { name: 'swipess-mcp', version: '1.0.0' },
      },
    }
  }
  if (method === 'ping') return { jsonrpc: '2.0', id, result: {} }
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } }
  if (method === 'tools/call') {
    const toolName = params?.name
    const result = callMcpTool(toolName, params?.arguments ?? {})
    if (!result) {
      return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool: ${toolName}` } }
    }
    return { jsonrpc: '2.0', id, result }
  }
  if (method === 'resources/list') return { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } }
  if (method === 'resources/read') {
    const uri = params?.uri
    if (uri === 'swipess://taste-profile') {
      return {
        jsonrpc: '2.0',
        id,
        result: { contents: [{ uri, mimeType: 'text/markdown', text: generateProfile(readEvents()) }] },
      }
    }
    if (uri === 'swipess://recent-events') {
      const events = readEvents().slice(-100).reverse()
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

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept, Mcp-Session-Id',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...CORS_HEADERS })
  res.end(JSON.stringify(data))
}

function isAuthorized(req) {
  if (!TOKEN) return true
  const header = req.headers.authorization ?? ''
  return header === `Bearer ${TOKEN}`
}

function readBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 5_000_000) {
        rejectBody(new Error('Payload too large'))
        req.destroy()
      }
    })
    req.on('end', () => resolveBody(body))
    req.on('error', rejectBody)
  })
}

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS)
    res.end()
    return
  }

  const parsed = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
  if (parsed.pathname === '/health' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, events: readEvents().length, profile: PROFILE_FILE })
    return
  }

  if (!isAuthorized(req)) {
    sendJson(res, 401, { ok: false, error: 'Unauthorized' })
    return
  }

  if (parsed.pathname === '/mcp') {
    if (req.method === 'GET') {
      res.writeHead(405, { Allow: 'POST, DELETE, OPTIONS', ...CORS_HEADERS })
      res.end()
      return
    }
    if (req.method === 'DELETE') {
      res.writeHead(204, CORS_HEADERS)
      res.end()
      return
    }
    if (req.method === 'POST') {
      try {
        const raw = await readBody(req)
        const payload = JSON.parse(raw)
        if (Array.isArray(payload)) {
          const replies = payload.map(handleJsonRpc).filter(Boolean)
          if (replies.length === 0) {
            res.writeHead(202, CORS_HEADERS)
            res.end()
            return
          }
          sendJson(res, 200, replies)
          return
        }
        const reply = handleJsonRpc(payload)
        if (!reply) {
          res.writeHead(202, CORS_HEADERS)
          res.end()
          return
        }
        sendJson(res, 200, reply)
      } catch (err) {
        sendJson(res, 400, {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: err instanceof Error ? err.message : 'Parse error' },
        })
      }
      return
    }
  }

  if (req.method === 'GET' && parsed.pathname === '/profile.md') {
    const md = generateProfile(readEvents())
    writeFileSync(PROFILE_FILE, md, 'utf8')
    res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', ...CORS_HEADERS })
    res.end(md)
    return
  }

  if (req.method === 'GET' && parsed.pathname === '/events') {
    const limit = Math.min(Math.max(Number(parsed.searchParams.get('limit') ?? 50), 1), 1000)
    const events = readEvents()
    sendJson(res, 200, { total: events.length, events: events.slice(-limit) })
    return
  }

  if (req.method === 'POST' && parsed.pathname === '/events') {
    try {
      const raw = await readBody(req)
      const parsedBody = JSON.parse(raw)
      const batch = Array.isArray(parsedBody) ? parsedBody : [parsedBody]
      const { accepted, total } = appendEvents(batch)
      if (accepted === 0) {
        sendJson(res, 400, { ok: false, error: 'No valid events provided' })
        return
      }
      sendJson(res, 201, { ok: true, accepted, total })
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON' })
    }
    return
  }

  sendJson(res, 404, { ok: false, error: 'Not found' })
})

server.listen(PORT, HOST, () => {
  console.log(`Swipess MCP & collector listening on http://${HOST}:${PORT}`)
  console.log(`  POST /mcp        -> Streamable HTTP MCP (4 tools, 2 resources)`)
  console.log(`  POST /events     -> ${EVENTS_FILE}`)
  console.log(`  GET  /profile.md -> ${PROFILE_FILE}`)
  console.log(`  GET  /health`)
  if (TOKEN) console.log('  Auth: Bearer token required (SWIPESS_COLLECTOR_TOKEN)')
})
