import { createSignal } from 'solid-js'
import { findSite } from '../wiki/catalogue.ts'
import type { FeedItem } from '../wiki/types.ts'

export const STORAGE_KEY = 'wiki-scroll.favorites.v1'

/**
 * A starred article, snapshotted at the moment it was starred so the favorites
 * feed renders instantly and offline, without refetching anything.
 */
export interface Favorite {
  siteId: string
  /** 0 when unknown (e.g. starred after following an in-article link); the title still resolves it. */
  pageId: number
  title: string
  /** ISO timestamp of the article's last edit, as known when starred. */
  updatedAt: string
  /** '' when there was none, so a favorite card never shimmers forever. */
  summary: string
  image?: { url: string; width: number; height: number }
  /** ISO timestamp of when the reader starred it. */
  savedAt: string
}

export type NewFavorite = Omit<Favorite, 'savedAt'>

export interface FavoritesStore {
  /** Most recently starred first. */
  favorites: () => Favorite[]
  isFavorite: (siteId: string, title: string) => boolean
  add: (favorite: NewFavorite) => void
  remove: (siteId: string, title: string) => void
}

/**
 * In-article links arrive as URL path segments ("Apple_II"), feed items carry
 * display titles ("Apple II"). Both must name the same favorite.
 */
export function normalizeTitle(title: string): string {
  return title.replace(/_/g, ' ')
}

function sameArticle(favorite: Favorite, siteId: string, title: string): boolean {
  return favorite.siteId === siteId && favorite.title === normalizeTitle(title)
}

function isImage(value: unknown): value is Favorite['image'] {
  if (typeof value !== 'object' || value === null) return false
  const image = value as Record<string, unknown>
  return (
    typeof image.url === 'string' &&
    typeof image.width === 'number' &&
    typeof image.height === 'number'
  )
}

function isFavorite(value: unknown): value is Favorite {
  if (typeof value !== 'object' || value === null) return false
  const entry = value as Record<string, unknown>
  return (
    typeof entry.siteId === 'string' &&
    typeof entry.pageId === 'number' &&
    typeof entry.title === 'string' &&
    typeof entry.updatedAt === 'string' &&
    typeof entry.summary === 'string' &&
    typeof entry.savedAt === 'string' &&
    (entry.image === undefined || isImage(entry.image))
  )
}

/**
 * Reads defensively, as followStore does: a corrupt value must never stop the
 * app from starting. Favorites from wikis that have left the catalogue (e.g. a
 * removed custom wiki) are dropped, since they could no longer be opened.
 */
function readStored(): Favorite[] {
  let raw: string | null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return []
  }
  if (raw === null) return []

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []

  return parsed.filter(
    (entry): entry is Favorite => isFavorite(entry) && findSite(entry.siteId) !== undefined,
  )
}

function writeStored(favorites: Favorite[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites))
  } catch {
    // A full or unavailable quota must not break starring; the favorite simply
    // will not survive a relaunch.
  }
}

export function createFavoritesStore(now: () => Date = () => new Date()): FavoritesStore {
  const [favorites, setFavorites] = createSignal<Favorite[]>(readStored())

  function commit(next: Favorite[]): void {
    setFavorites(next)
    writeStored(next)
  }

  return {
    favorites,

    isFavorite: (siteId, title) => favorites().some((f) => sameArticle(f, siteId, title)),

    add(favorite) {
      if (favorites().some((f) => sameArticle(f, favorite.siteId, favorite.title))) return
      if (!findSite(favorite.siteId)) return
      const entry: Favorite = {
        ...favorite,
        title: normalizeTitle(favorite.title),
        savedAt: now().toISOString(),
      }
      commit([entry, ...favorites()])
    },

    remove(siteId, title) {
      if (!favorites().some((f) => sameArticle(f, siteId, title))) return
      commit(favorites().filter((f) => !sameArticle(f, siteId, title)))
    },
  }
}

/** The app's one favorites store. */
export const favoritesStore = createFavoritesStore()

/** Lets the favorites feed reuse ArticleCard, which already knows how to open an article. */
export function favoriteToFeedItem(favorite: Favorite): FeedItem {
  return {
    id: `${favorite.siteId}:${favorite.pageId}`,
    pageId: favorite.pageId,
    title: favorite.title,
    updatedAt: new Date(favorite.updatedAt),
    summary: favorite.summary,
    image: favorite.image,
  }
}
