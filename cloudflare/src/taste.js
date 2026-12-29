// Shared reading-taste analytics and MCP tool/resource definitions for Bleedr.

export function formatDuration(ms) {
  if (!ms || ms <= 0) return '0s'
  const secs = Math.round(ms / 1000)
  if (secs < 60) return `${secs}s`
  return `${Math.floor(secs / 60)}m ${secs % 60}s`
}

export function isSaveAction(action) {
  return action === 'save' || action === 'read_and_save' || action === 'swipe_right' || action === 'reader_save'
}

export function isReadAction(action) {
  return action === 'read' || action === 'read_and_save'
}

export function isSkipAction(action) {
  return action === 'skip' || action === 'swipe_left'
}

function normAction(action) {
  if (action === 'swipe_right' || action === 'reader_save') return 'save'
  if (action === 'swipe_left') return 'skip'
  return String(action ?? '').trim()
}

export function resolveArticleEvents(events) {
  const byKey = new Map()

  for (let i = 0; i < events.length; i++) {
    const ev = events[i]
    if (!ev || typeof ev !== 'object') continue
    const entryId = Number(ev.entry_id ?? 0)
    const url = String(ev.url ?? '').trim()
    const key = entryId > 0 ? `e:${entryId}` : url ? `u:${url}` : `i:${i}`
    const act = normAction(ev.action)

    if (act === 'undo') {
      byKey.delete(key)
      continue
    }

    const prev = byKey.get(key)
    if (!prev) {
      byKey.set(key, { ...ev, action: act })
      continue
    }

    const prevAct = normAction(prev.action)
    const maxDwell = Math.max(Number(prev.dwell_ms ?? 0), Number(ev.dwell_ms ?? 0))
    const maxPct = Math.max(Number(prev.read_pct ?? 0), Number(ev.read_pct ?? 0))
    const merged = { ...prev, ...ev, dwell_ms: maxDwell, read_pct: maxPct }

    if (act === 'read_and_save') {
      merged.action = 'read_and_save'
      merged.signal = 4
    } else if (act === 'save') {
      if (isReadAction(prevAct)) {
        merged.action = 'read_and_save'
        merged.signal = 4
      } else {
        merged.action = 'save'
        merged.signal = 3
      }
    } else if (act === 'read') {
      if (isSaveAction(prevAct)) {
        merged.action = 'read_and_save'
        merged.signal = 4
      } else {
        merged.action = 'read'
        merged.signal = 2
      }
    } else if (act === 'skip') {
      if (isReadAction(prevAct) || isSaveAction(prevAct)) {
        merged.action = prevAct
        merged.signal = Number(prev.signal ?? 0)
      } else {
        merged.action = 'skip'
        merged.signal = -1
      }
    } else if (act === 'skim') {
      if (prevAct !== 'skim') {
        merged.action = prevAct
        merged.signal = Number(prev.signal ?? 0)
      } else {
        merged.action = 'skim'
        merged.signal = 0
      }
    } else if (act === 'open_browser' || act === 'share') {
      if (isReadAction(prevAct) || isSaveAction(prevAct)) {
        merged.action = prevAct
        merged.signal = Number(prev.signal ?? 0)
      } else {
        merged.action = act
        merged.signal = 2
      }
    }

    byKey.set(key, merged)
  }

  return [...byKey.values()]
}

export function computeStats(events) {
  const resolved = resolveArticleEvents(events)
  let saved = 0
  let read = 0
  let skipped = 0
  let skimmed = 0
  const feeds = new Map()
  const tags = new Map()

  for (const ev of resolved) {
    const sig = Number(ev.signal ?? 0)
    const feedName = String(ev.feed_title || ev.domain || 'Unknown Feed').trim()
    const f = feeds.get(feedName) ?? {
      feed: feedName,
      liked: 0,
      read: 0,
      skipped: 0,
      skimmed: 0,
      readMs: 0,
      readPctSum: 0,
      readCount: 0,
      score: 0,
    }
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
  return { total: resolved.length, saved, read, skipped, skimmed, feeds: feedList, tags: tagList }
}

export function generateProfile(events) {
  const resolved = resolveArticleEvents(events)
  const { saved, read, skipped, skimmed, feeds: feedList, tags: tagList } = computeStats(resolved)
  const triaged = saved + read + skipped
  const engagePct = triaged > 0 ? Math.round(((saved + read) * 100) / triaged) : 0

  const lines = [
    '# Reading Taste Profile (Bleedr)',
    '',
    `Updated: ${new Date().toISOString()}`,
    '',
    '## Summary',
    `- Total signals: ${resolved.length}`,
    `- Saved: ${saved}`,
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
  const hi = [...resolved].reverse().filter((e) => Number(e.signal ?? 0) >= 2).slice(0, 15)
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
  const lo = [...resolved].reverse().filter((e) => isSkipAction(e.action)).slice(0, 15)
  if (lo.length === 0) {
    lines.push('- None yet.')
  } else {
    for (const e of lo) {
      lines.push(`- ${e.title || e.url} — *${e.feed_title || e.domain || ''}*`)
    }
  }

  return `${lines.join('\n')}\n`
}

export const MCP_TOOLS = [
  {
    name: 'record_reading_event',
    description: 'Record a swipe, open, read, or save reading event from Bleedr into the reading taste log.',
    inputSchema: {
      type: 'object',
      properties: {
        event: {
          type: 'object',
          description: 'Full UsageEvent JSON object from Bleedr.',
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
    description: 'Query logged Bleedr reading/swipe events with optional filters.',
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
    description: 'Return ranked feed and topic/tag affinity statistics computed from all logged Bleedr events.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'suggest_feeds',
    description: 'Submit one or more RSS/Atom/OPDS feed recommendations into the user\'s Bleedr Discover inbox (Agent Picks). Call get_taste_profile first to tailor picks and explain why each feed matches.',
    inputSchema: {
      type: 'object',
      properties: {
        feeds: {
          type: 'array',
          description: 'List of recommended feeds.',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              url: { type: 'string', description: 'Direct RSS, Atom, or OPDS feed URL' },
              site_url: { type: 'string' },
              reason: { type: 'string', description: 'Short explanation of why this matches the user\'s reading taste' },
              topics: { type: 'array', items: { type: 'string' } },
              source_agent: { type: 'string', description: 'Optional agent name (e.g. Claude, Cursor)' },
            },
            required: ['url'],
          },
        },
        source_agent: { type: 'string', description: 'Default agent label applied to all feeds in this batch' },
      },
      required: ['feeds'],
    },
  },
  {
    name: 'suggest_articles',
    description: 'Submit one or more specific article recommendations into the user\'s Bleedr Discover inbox (Agent Picks).',
    inputSchema: {
      type: 'object',
      properties: {
        articles: {
          type: 'array',
          description: 'List of recommended articles.',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              url: { type: 'string', description: 'Direct article URL' },
              feed_title: { type: 'string', description: 'Publication or blog name' },
              reason: { type: 'string', description: 'Short explanation of why the user will like this article' },
              topics: { type: 'array', items: { type: 'string' } },
              source_agent: { type: 'string' },
            },
            required: ['url'],
          },
        },
        source_agent: { type: 'string' },
      },
      required: ['articles'],
    },
  },
  {
    name: 'get_discovery_feedback',
    description: 'Return previous Agent Picks along with the user\'s feedback status (pending, subscribed, saved, accepted, dismissed) so future suggestions improve.',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', description: 'Optional status filter: pending, subscribed, saved, accepted, dismissed' },
        limit: { type: 'number', description: 'Max number of items to return (default 50, max 200)' },
      },
    },
  },
]

export const MCP_RESOURCES = [
  {
    uri: 'bleedr://taste-profile',
    name: 'Reading Taste Profile',
    description: 'Live Markdown summary of liked/disliked RSS feeds, topics, and articles.',
    mimeType: 'text/markdown',
  },
  {
    uri: 'bleedr://recent-events',
    name: 'Recent Reading Signals',
    description: 'Latest 100 raw Bleedr reading/swipe events as JSON.',
    mimeType: 'application/json',
  },
]

export function mcpToolResult(data, isError = false) {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2)
  return isError ? { content: [{ type: 'text', text }], isError: true } : { content: [{ type: 'text', text }] }
}
