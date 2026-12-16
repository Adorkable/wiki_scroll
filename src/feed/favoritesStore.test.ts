import { beforeEach, describe, expect, it } from 'vitest'
import {
  STORAGE_KEY,
  createFavoritesStore,
  favoriteToFeedItem,
  type NewFavorite,
} from './favoritesStore.ts'

beforeEach(() => {
  localStorage.clear()
})

function apple(overrides: Partial<NewFavorite> = {}): NewFavorite {
  return {
    siteId: 'wikipedia:en',
    pageId: 856,
    title: 'Apple II',
    updatedAt: '2026-12-01T10:00:00.000Z',
    summary: 'An 8-bit home computer.',
    ...overrides,
  }
}

describe('createFavoritesStore', () => {
  it('starts empty', () => {
    expect(createFavoritesStore().favorites()).toEqual([])
  })

  it('adds and reports a favorite', () => {
    const store = createFavoritesStore()
    store.add(apple())
    expect(store.isFavorite('wikipedia:en', 'Apple II')).toBe(true)
    expect(store.isFavorite('wikipedia:ja', 'Apple II')).toBe(false)
  })

  it('persists across instances', () => {
    createFavoritesStore().add(apple())
    expect(createFavoritesStore().favorites().map((f) => f.title)).toEqual(['Apple II'])
  })

  it('removes a favorite, persistently', () => {
    const store = createFavoritesStore()
    store.add(apple())
    store.remove('wikipedia:en', 'Apple II')
    expect(store.favorites()).toEqual([])
    expect(createFavoritesStore().favorites()).toEqual([])
  })

  it('lists the most recently starred first', () => {
    let tick = 0
    const store = createFavoritesStore(() => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)))
    store.add(apple({ title: 'First' }))
    store.add(apple({ title: 'Second' }))
    expect(store.favorites().map((f) => f.title)).toEqual(['Second', 'First'])
  })

  it('ignores a duplicate star', () => {
    const store = createFavoritesStore()
    store.add(apple())
    store.add(apple())
    expect(store.favorites()).toHaveLength(1)
  })

  it('treats URL-style and display titles as the same article', () => {
    // Feed cards carry "Apple II"; in-article links arrive as "Apple_II".
    const store = createFavoritesStore()
    store.add(apple({ title: 'Apple_II' }))
    expect(store.isFavorite('wikipedia:en', 'Apple II')).toBe(true)
    store.remove('wikipedia:en', 'Apple II')
    expect(store.favorites()).toEqual([])
  })

  it('refuses a site that is not in the catalogue', () => {
    const store = createFavoritesStore()
    store.add(apple({ siteId: 'nosuchwiki:en' }))
    expect(store.favorites()).toEqual([])
  })

  describe('defensive reads', () => {
    it('falls back to empty when the stored value is not JSON', () => {
      localStorage.setItem(STORAGE_KEY, 'not json')
      expect(createFavoritesStore().favorites()).toEqual([])
    })

    it('falls back to empty when the stored value is not an array', () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ a: 1 }))
      expect(createFavoritesStore().favorites()).toEqual([])
    })

    it('drops malformed entries and sites no longer in the catalogue', () => {
      const good = { ...apple(), savedAt: '2026-12-02T00:00:00.000Z' }
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([good, { ...good, siteId: 'retired:xx' }, { title: 'no fields' }, 42]),
      )
      expect(createFavoritesStore().favorites()).toEqual([good])
    })
  })
})

describe('favoriteToFeedItem', () => {
  it('produces an item ArticleCard can open', () => {
    const item = favoriteToFeedItem({ ...apple(), savedAt: '2026-12-02T00:00:00.000Z' })
    expect(item.id).toBe('wikipedia:en:856')
    expect(item.updatedAt.toISOString()).toBe('2026-12-01T10:00:00.000Z')
    expect(item.summary).toBe('An 8-bit home computer.')
  })
})
