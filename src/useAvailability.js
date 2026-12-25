import { useCallback, useEffect, useRef, useState } from 'react'

// 單次查詢約需 2～3 秒，所以進入時間頁後先在背景把所有日期查好
const PREFETCH_WORKERS = 4
// 超過這個時間的資料仍先顯示，同時在背景更新
const FRESH_MS = 60_000

/**
 * 查詢並暫存可預約時段。
 * 回傳的 getEntry(date) 為 undefined 時代表還在查詢中。
 */
export function useAvailability({ apiUrl, stylistId, duration, date, prefetchDates, openTimes }) {
  const [entries, setEntries] = useState({})
  const [reloadKey, setReloadKey] = useState(0)
  const cache = useRef({})
  const inflight = useRef(new Map())

  const enabled = Boolean(stylistId) && duration > 0
  const scope = `${stylistId}|${duration}`

  const load = useCallback((targetDate) => {
    const key = `${scope}|${targetDate}`
    const running = inflight.current
    if (running.has(key)) return running.get(key)

    const save = (entry) => {
      // reset() 之後才回來的舊結果不要寫入
      if (inflight.current !== running) return
      cache.current = { ...cache.current, [key]: entry }
      setEntries(cache.current)
    }

    // 上次失敗的話，重查時回到「查詢中」
    if (cache.current[key]?.error) save(undefined)

    const request = (async () => {
      try {
        const params = new URLSearchParams({
          date: targetDate,
          stylistId: String(stylistId),
          duration: String(duration),
          _: String(Date.now()),
        })
        const response = await fetch(`${apiUrl}?${params}`)
        if (!response.ok) throw new Error('無法取得可預約時段')

        const result = await response.json()
        if (!result.ok) throw new Error(result.message || '無法取得可預約時段')

        // 系統可能回傳網站沒開放的時段（例如 20:30），這裡先濾掉
        const times = (result.times || []).filter(time => openTimes.includes(time))
        save({ times, message: result.message || '', at: Date.now() })
      } catch (error) {
        // 背景更新失敗時，保留原本查到的時段
        if (!cache.current[key]) {
          const message = error instanceof TypeError ? '' : error.message
          save({ times: [], error: message || '查詢時段失敗，請稍後再試', at: 0 })
        }
      } finally {
        running.delete(key)
      }
    })()

    running.set(key, request)
    return request
  }, [apiUrl, scope, stylistId, duration, openTimes])

  // 目前選的日期優先查，不用排隊
  useEffect(() => {
    if (!enabled) return
    const entry = cache.current[`${scope}|${date}`]
    if (!entry || Date.now() - entry.at > FRESH_MS) load(date)
  }, [enabled, scope, date, load, reloadKey])

  // 其他日期在背景分批查
  useEffect(() => {
    if (!enabled || !prefetchDates) return undefined
    let stopped = false
    const queue = [...prefetchDates]
    const work = async () => {
      while (!stopped && queue.length > 0) {
        const next = queue.shift()
        if (!cache.current[`${scope}|${next}`]) await load(next)
      }
    }
    for (let i = 0; i < PREFETCH_WORKERS; i += 1) work()
    return () => { stopped = true }
  }, [enabled, scope, prefetchDates, load, reloadKey])

  const getEntry = (targetDate) => entries[`${scope}|${targetDate}`]
  const reload = () => setReloadKey(k => k + 1)
  // 使用者主動重查：清掉舊結果，讓畫面回到「查詢中」
  const refresh = () => {
    cache.current = { ...cache.current, [`${scope}|${date}`]: undefined }
    setEntries(cache.current)
    load(date)
  }
  const reset = () => {
    cache.current = {}
    inflight.current = new Map()
    setEntries({})
    reload()
  }

  return { getEntry, refresh, reset }
}
