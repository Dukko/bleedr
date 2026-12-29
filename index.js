import { services } from 'blood-native'
import 'blood-native/entry'

const BG_TASK_NAME = 'bleedr-check-new-entries'
const CHANNEL_ID = 'bleedr-queue'
const SNAPSHOT_FILE = 'bleedr-notifications.json'
const MAX_KNOWN_IDS = 500

const hasRequire = typeof require === 'function'

function tryRequire(loader) {
  if (!hasRequire) return null
  try {
    return loader()
  } catch {
    return null
  }
}

function getNotifications() {
  return tryRequire(() => require('expo-notifications'))
}

function getBackgroundTask() {
  return tryRequire(() => require('expo-background-task'))
}

function getTaskManager() {
  return tryRequire(() => require('expo-task-manager'))
}

function getReactNative() {
  return tryRequire(() => require('react-native'))
}

function getFileSystem() {
  return tryRequire(() => require('expo-file-system'))
}

function getBleedrStore() {
  const expo = tryRequire(() => require('expo'))
  if (!expo?.requireOptionalNativeModule) return null
  try {
    return expo.requireOptionalNativeModule('BleedrStore')
  } catch {
    return null
  }
}

function trimSlash(raw) {
  return String(raw ?? '').trim().replace(/\/+$/, '')
}

function mergeKnownIds(a, b) {
  const seen = new Set()
  const out = []
  const append = (list) => {
    if (!Array.isArray(list)) return
    for (const raw of list) {
      const id = Number(raw)
      if (!Number.isFinite(id) || id <= 0 || seen.has(id)) continue
      seen.add(id)
      out.push(id)
    }
  }
  append(a)
  append(b)
  if (out.length > MAX_KNOWN_IDS) {
    return out.slice(out.length - MAX_KNOWN_IDS)
  }
  return out
}

function readSnapshot() {
  const fs = getFileSystem()
  if (!fs?.File || !fs?.Paths?.document) return null
  try {
    const file = new fs.File(fs.Paths.document, SNAPSHOT_FILE)
    if (!file.exists) return null
    const parsed = JSON.parse(file.textSync())
    if (parsed && typeof parsed === 'object') return parsed
  } catch {}
  return null
}

function writeSnapshot(snapshot) {
  const fs = getFileSystem()
  if (!fs?.File || !fs?.Paths?.document) return false
  try {
    const file = new fs.File(fs.Paths.document, SNAPSHOT_FILE)
    file.writeSync(JSON.stringify(snapshot))
    return true
  } catch {
    return false
  }
}

async function ensureChannel(Notifications) {
  const rn = getReactNative()
  if (!Notifications || rn?.Platform?.OS !== 'android') return
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'New Queue Items',
      description: 'Alerts when new unread articles arrive in your Miniflux queue',
      importance: Notifications.AndroidImportance?.DEFAULT ?? 5,
      showBadge: true,
      sound: 'default',
      vibrationPattern: [0, 200],
      lightColor: '#DC2626',
    })
  } catch {}
}

function formatPermissionStatus(Notifications, perms, backgroundAvailable) {
  if (!perms) {
    return { status: 'unavailable', canAskAgain: false, backgroundAvailable: false }
  }
  const iosStatus = perms.ios?.status
  const provisional = Notifications?.IosAuthorizationStatus?.PROVISIONAL
  const ephemeral = Notifications?.IosAuthorizationStatus?.EPHEMERAL
  const granted =
    Boolean(perms.granted) ||
    perms.status === 'granted' ||
    (provisional !== undefined && iosStatus === provisional) ||
    (ephemeral !== undefined && iosStatus === ephemeral)
  const status = granted ? 'granted' : perms.status === 'denied' ? 'denied' : 'undetermined'
  return {
    status,
    canAskAgain: perms.canAskAgain !== false,
    backgroundAvailable: Boolean(backgroundAvailable),
  }
}

async function isBackgroundAvailable() {
  const BackgroundTask = getBackgroundTask()
  if (!BackgroundTask?.getStatusAsync) return false
  try {
    const st = await BackgroundTask.getStatusAsync()
    return st === (BackgroundTask.BackgroundTaskStatus?.Available ?? 2)
  } catch {
    return false
  }
}

function buildQueueNotification(count, firstTitle, firstFeed) {
  const safeCount = Math.max(1, Math.floor(Number(count) || 1))
  const cleanTitle = String(firstTitle ?? '').trim()
  const cleanFeed = String(firstFeed ?? '').trim()
  if (safeCount === 1) {
    return {
      title: cleanFeed || 'New in Bleedr',
      body: cleanTitle || '1 new unread article in your queue.',
    }
  }
  const title = `${safeCount} new items in Bleedr`
  const body = cleanTitle
    ? `${cleanTitle} and ${safeCount - 1} more waiting in your stack.`
    : `${safeCount} new unread articles waiting in your stack.`
  return { title, body }
}

async function scheduleLocalNotification(Notifications, { title, body, badgeCount, data }) {
  if (!Notifications?.scheduleNotificationAsync) return false
  await ensureChannel(Notifications)
  const content = {
    title,
    body,
    sound: 'default',
    data: data ?? { type: 'new_entries' },
  }
  if (typeof badgeCount === 'number' && Number.isFinite(badgeCount) && badgeCount >= 0) {
    content.badge = Math.floor(badgeCount)
  }
  const rn = getReactNative()
  const trigger = rn?.Platform?.OS === 'android' ? { channelId: CHANNEL_ID } : null
  await Notifications.scheduleNotificationAsync({ content, trigger })
  return true
}

async function runBackgroundCheck() {
  const BackgroundTask = getBackgroundTask()
  const Result = BackgroundTask?.BackgroundTaskResult ?? { Success: 1, Failed: 2 }
  const Notifications = getNotifications()
  const snapshot = readSnapshot()
  if (!snapshot) return Result.Success

  const baseUrl = trimSlash(snapshot.minifluxUrl)
  const apiKey = String(snapshot.minifluxApiKey ?? '').trim()
  const alertsOn = Boolean(snapshot.notificationsEnabled)
  const badgeOn = Boolean(snapshot.badgeEnabled)
  if (!baseUrl || !apiKey || (!alertsOn && !badgeOn)) {
    return Result.Success
  }

  try {
    const resp = await fetch(`${baseUrl}/v1/entries?status=unread&direction=desc&limit=50`, {
      method: 'GET',
      headers: { 'X-Auth-Token': apiKey },
    })
    if (!resp.ok) return Result.Failed
    const payload = await resp.json()
    const entries = Array.isArray(payload?.entries) ? payload.entries : []
    const total = Math.max(Number(payload?.total ?? 0) || 0, entries.length)

    if (badgeOn && Notifications?.setBadgeCountAsync) {
      await Notifications.setBadgeCountAsync(total).catch(() => {})
    }

    const knownSet = new Set(Array.isArray(snapshot.knownEntryIds) ? snapshot.knownEntryIds.map(Number) : [])
    const newEntries = entries.filter((entry) => {
      const id = Number(entry?.id)
      return Number.isFinite(id) && id > 0 && !knownSet.has(id)
    })

    if (alertsOn && snapshot.seeded && newEntries.length > 0 && Notifications) {
      const first = newEntries[0]
      const feedTitle = String(first?.feed?.title ?? '').trim()
      const copy = buildQueueNotification(newEntries.length, first?.title, feedTitle)
      await scheduleLocalNotification(Notifications, {
        title: copy.title,
        body: copy.body,
        badgeCount: badgeOn ? total : undefined,
        data: { type: 'new_entries', count: newEntries.length, topEntryId: Number(first?.id ?? 0) },
      })
    }

    const updatedIds = mergeKnownIds(
      snapshot.knownEntryIds,
      entries.map((entry) => Number(entry?.id)),
    )
    writeSnapshot({
      ...snapshot,
      seeded: true,
      knownEntryIds: updatedIds,
      lastCheckedAt: Date.now(),
      lastUnreadTotal: total,
    })
    return Result.Success
  } catch {
    return Result.Failed
  }
}

function initNativeNotifications() {
  if (!hasRequire) return
  const Notifications = getNotifications()
  if (Notifications?.setNotificationHandler) {
    try {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      })
    } catch {}
  }

  const TaskManager = getTaskManager()
  if (TaskManager?.defineTask) {
    try {
      if (!TaskManager.isTaskDefined?.(BG_TASK_NAME)) {
        TaskManager.defineTask(BG_TASK_NAME, runBackgroundCheck)
      }
    } catch {}
  }
}

initNativeNotifications()

services.add('notifications', {
  async status() {
    const Notifications = getNotifications()
    if (!Notifications?.getPermissionsAsync) {
      return { status: 'unavailable', canAskAgain: false, backgroundAvailable: false }
    }
    const [perms, bg] = await Promise.all([
      Notifications.getPermissionsAsync(),
      isBackgroundAvailable(),
    ])
    return formatPermissionStatus(Notifications, perms, bg)
  },

  async request() {
    const Notifications = getNotifications()
    if (!Notifications?.requestPermissionsAsync) {
      return { status: 'unavailable', canAskAgain: false, backgroundAvailable: false }
    }
    await ensureChannel(Notifications)
    const [perms, bg] = await Promise.all([
      Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: true, allowSound: true },
      }),
      isBackgroundAvailable(),
    ])
    return formatPermissionStatus(Notifications, perms, bg)
  },

  openSettings() {
    const rn = getReactNative()
    if (rn?.Linking?.openSettings) {
      rn.Linking.openSettings()
      return true
    }
    return false
  },

  async setBadge(count) {
    const safeCount = Math.max(0, Math.floor(Number(count) || 0))
    const Notifications = getNotifications()
    if (Notifications?.setBadgeCountAsync) {
      try {
        return await Notifications.setBadgeCountAsync(safeCount)
      } catch {
        return false
      }
    }
    if (typeof document !== 'undefined') {
      document.title = safeCount > 0 ? `(${safeCount}) Bleedr` : 'Bleedr'
      return true
    }
    return false
  },

  async clearDelivered() {
    const Notifications = getNotifications()
    if (Notifications?.dismissAllNotificationsAsync) {
      try {
        await Notifications.dismissAllNotificationsAsync()
        return true
      } catch {
        return false
      }
    }
    return false
  },

  async notifyNew(count, firstTitle, firstFeed, badgeCount) {
    const Notifications = getNotifications()
    const copy = buildQueueNotification(count, firstTitle, firstFeed)
    const safeBadge = typeof badgeCount === 'number' && badgeCount >= 0 ? Math.floor(badgeCount) : undefined
    if (Notifications) {
      try {
        return await scheduleLocalNotification(Notifications, {
          title: copy.title,
          body: copy.body,
          badgeCount: safeBadge,
          data: { type: 'new_entries', count: Number(count) || 1 },
        })
      } catch {
        return false
      }
    }
    if (typeof globalThis.Notification === 'function' && globalThis.Notification.permission === 'granted') {
      new globalThis.Notification(copy.title, { body: copy.body })
      return true
    }
    return false
  },

  async sendTest(badgeCount) {
    const Notifications = getNotifications()
    if (!Notifications) {
      return { ok: false, status: 'unavailable' }
    }
    await ensureChannel(Notifications)
    let perms = await Notifications.getPermissionsAsync()
    let formatted = formatPermissionStatus(Notifications, perms, false)
    if (formatted.status === 'undetermined') {
      perms = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: true, allowSound: true },
      })
      formatted = formatPermissionStatus(Notifications, perms, false)
    }
    if (formatted.status !== 'granted') {
      return { ok: false, status: formatted.status }
    }
    const safeBadge = typeof badgeCount === 'number' && badgeCount >= 0 ? Math.floor(badgeCount) : undefined
    if (safeBadge !== undefined && Notifications.setBadgeCountAsync) {
      await Notifications.setBadgeCountAsync(safeBadge).catch(() => {})
    }
    await scheduleLocalNotification(Notifications, {
      title: 'Bleedr Notifications Ready',
      body: 'You will be alerted when new articles arrive in your queue.',
      badgeCount: safeBadge,
      data: { type: 'test' },
    })
    return { ok: true, status: 'granted' }
  },

  async syncBackground(rawConfig) {
    const cfg = typeof rawConfig === 'string' ? JSON.parse(rawConfig) : (rawConfig ?? {})
    const existing = readSnapshot()
    const mergedIds = mergeKnownIds(existing?.knownEntryIds, cfg.knownEntryIds)
    const nextSnapshot = {
      minifluxUrl: trimSlash(cfg.minifluxUrl),
      minifluxApiKey: String(cfg.minifluxApiKey ?? '').trim(),
      notificationsEnabled: Boolean(cfg.notificationsEnabled),
      badgeEnabled: Boolean(cfg.badgeEnabled),
      intervalMinutes: Math.max(15, Number(cfg.intervalMinutes) || 30),
      seeded: Boolean(cfg.seeded || existing?.seeded),
      knownEntryIds: mergedIds,
      updatedAt: Date.now(),
    }
    writeSnapshot(nextSnapshot)

    const BackgroundTask = getBackgroundTask()
    const TaskManager = getTaskManager()
    if (!BackgroundTask) return { registered: false }

    const shouldRun =
      Boolean(nextSnapshot.minifluxUrl) &&
      Boolean(nextSnapshot.minifluxApiKey) &&
      (nextSnapshot.notificationsEnabled || nextSnapshot.badgeEnabled)

    try {
      const alreadyRegistered = TaskManager?.isTaskRegisteredAsync
        ? await TaskManager.isTaskRegisteredAsync(BG_TASK_NAME)
        : false
      if (shouldRun) {
        await BackgroundTask.registerTaskAsync(BG_TASK_NAME, {
          minimumInterval: nextSnapshot.intervalMinutes,
        })
        return { registered: true }
      }
      if (alreadyRegistered) {
        await BackgroundTask.unregisterTaskAsync(BG_TASK_NAME)
      }
      return { registered: false }
    } catch {
      return { registered: false }
    }
  },

  addListener(event, run) {
    if (event !== 'tap') return { remove() {} }
    const Notifications = getNotifications()
    if (!Notifications?.addNotificationResponseReceivedListener) {
      return { remove() {} }
    }
    try {
      const initial = Notifications.getLastNotificationResponse?.()
      if (initial) {
        const data = initial.notification?.request?.content?.data ?? {}
        Notifications.clearLastNotificationResponse?.()
        setTimeout(() => run(data), 0)
      }
    } catch {}
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data ?? {}
      run(data)
    })
    return {
      remove() {
        try {
          sub?.remove?.()
        } catch {}
      },
    }
  },
})

services.add('icloud', {
  async loadCredentials() {
    const store = getBleedrStore()
    if (!store?.loadCloudCredentials) {
      return {
        ok: false,
        available: false,
        found: false,
        payload: '',
        error: 'iCloud Keychain requires iOS.',
      }
    }
    try {
      return await store.loadCloudCredentials()
    } catch (err) {
      return {
        ok: false,
        available: false,
        found: false,
        payload: '',
        error: String(err?.message ?? err ?? 'iCloud Keychain read failed.'),
      }
    }
  },

  async saveCredentials(payload) {
    const store = getBleedrStore()
    if (!store?.saveCloudCredentials) {
      return {
        ok: false,
        available: false,
        error: 'iCloud Keychain requires iOS.',
      }
    }
    try {
      return await store.saveCloudCredentials(String(payload ?? ''))
    } catch (err) {
      return {
        ok: false,
        available: false,
        error: String(err?.message ?? err ?? 'iCloud Keychain save failed.'),
      }
    }
  },

  async clearCredentials() {
    const store = getBleedrStore()
    if (!store?.clearCloudCredentials) {
      return {
        ok: false,
        available: false,
        error: 'iCloud Keychain requires iOS.',
      }
    }
    try {
      return await store.clearCloudCredentials()
    } catch (err) {
      return {
        ok: false,
        available: false,
        error: String(err?.message ?? err ?? 'iCloud Keychain delete failed.'),
      }
    }
  },
})
