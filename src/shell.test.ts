import { describe, expect, it, vi } from 'vitest'
import { createSignal } from 'solid-js'
import { render } from 'solid-js/web'
import { MemoryRouter, Route } from '@solidjs/router'
import AppBar from './components/AppBar.tsx'
import SettingsRoute from './routes/SettingsRoute.tsx'
import ArticleCard from './components/ArticleCard.tsx'
import Drawer from './components/Drawer.tsx'
import type { FeedItem } from './wiki/types.ts'
import { articleHref } from './components/ArticleCard.tsx'
import { favoritesStore } from './feed/favoritesStore.ts'
import FavoritesRoute from './routes/FavoritesRoute.tsx'

/**
 * Proves the shell actually mounts in a DOM, catching runtime errors the type
 * checker cannot see. Deliberately asserts presence and text content only —
 * no layout or styling assertions, which would be brittle while the design is
 * still being tuned by eye.
 */
describe('app shell rendering', () => {
  it('mounts the settings route with app bar and drawer-free shell', () => {
    const host = document.createElement('div')
    document.body.append(host)

    const dispose = render(
      () => MemoryRouter({ children: Route({ path: '/', component: SettingsRoute }) }),
      host,
    )

    expect(host.querySelector('h1')?.textContent).toBe('Settings')
    expect(host.querySelector('button[aria-label="Go back"]')).not.toBeNull()
    // The Wikis row summarises the follow count and links to the wikis screen.
    expect(host.textContent).toContain('Wikis')
    expect(host.querySelector('a[href="/settings/wikis"]')).not.toBeNull()
    dispose()
  })

  it('renders an article card with title, time, image and read more', () => {
    const item: FeedItem = {
      id: 'wikipedia-en:1',
      pageId: 1,
      title: 'Apple II (original)',
      updatedAt: new Date(Date.now() - 5 * 60 * 1000),
      summary: 'The Apple II is an 8-bit home computer.',
      image: { url: 'https://upload.wikimedia.org/a.jpg', width: 800, height: 709 },
    }

    const host = document.createElement('div')
    document.body.append(host)

    const dispose = render(
      () =>
        MemoryRouter({
          children: Route({ path: '/', component: () => ArticleCard({ item }) }),
        }),
      host,
    )

    expect(host.textContent).toContain('Apple II (original)')
    expect(host.textContent).toContain('5 minutes ago')
    expect(host.textContent).toContain('… read more')
    const img = host.querySelector('img')
    expect(img?.getAttribute('src')).toBe('https://upload.wikimedia.org/a.jpg')
    // Reserves space before the image loads, so the feed does not jump under
    // the reader while scrolling.
    expect(img?.getAttribute('style')).toContain('aspect-ratio')
    expect(img?.getAttribute('width')).toBe('800')
    dispose()
  })

  it('renders the drawer only when open', () => {
    const host = document.createElement('div')
    document.body.append(host)

    const dispose = render(
      () =>
        MemoryRouter({
          children: Route({
            path: '/',
            component: () => Drawer({ open: true, onClose: () => {}, onAbout: () => {} }),
          }),
        }),
      host,
    )

    expect(host.querySelector('nav[aria-label="Main menu"]')).not.toBeNull()
    expect(host.textContent).toContain('Settings')
    dispose()
  })

  it('keeps the drawer mounted while it animates out, then removes it', () => {
    vi.useFakeTimers()
    const host = document.createElement('div')
    document.body.append(host)
    const [open, setOpen] = createSignal(true)

    const dispose = render(
      () =>
        MemoryRouter({
          children: Route({
            path: '/',
            component: () =>
              Drawer({
                get open() {
                  return open()
                },
                onClose: () => setOpen(false),
                onAbout: () => {},
              }),
          }),
        }),
      host,
    )

    setOpen(false)
    const nav = host.querySelector('nav[aria-label="Main menu"]')
    expect(nav).not.toBeNull()
    expect((nav as HTMLElement & { inert?: boolean }).inert || nav!.hasAttribute('inert')).toBe(true)

    vi.advanceTimersByTime(200)
    expect(host.querySelector('nav[aria-label="Main menu"]')).toBeNull()

    dispose()
    vi.useRealTimers()
  })
})

describe('articleHref', () => {
  it('builds a three-segment route from the item id', () => {
    expect(
      articleHref({
        id: 'wikipedia:ja:1',
        pageId: 1,
        title: '猫',
        updatedAt: new Date(),
        summary: '',
      }),
    ).toBe('/article/wikipedia/ja/%E7%8C%AB')
  })

  it('encodes titles containing slashes', () => {
    expect(
      articleHref({
        id: 'wikibooks:en:2',
        pageId: 2,
        title: 'Cookbook/Rice',
        updatedAt: new Date(),
        summary: '',
      }),
    ).toBe('/article/wikibooks/en/Cookbook%2FRice')
  })
})

describe('app bar trailing action', () => {
  it('renders a trailing slot when given one', () => {
    const host = document.createElement('div')
    document.body.append(host)

    // Built imperatively: this file is .ts, so it cannot contain JSX, and the
    // vitest include pattern only picks up src/**/*.test.ts.
    const anchor = document.createElement('a')
    anchor.href = 'https://minecraft.wiki/w/Anvil'
    anchor.target = '_blank'
    anchor.setAttribute('aria-label', 'Open Anvil on the wiki')
    anchor.textContent = 'icon'

    const dispose = render(
      () =>
        MemoryRouter({
          children: Route({
            path: '/',
            component: () =>
              AppBar({
                title: 'Anvil',
                leading: 'back',
                onLeadingClick: () => {},
                trailing: anchor,
              }),
          }),
        }),
      host,
    )

    const link = host.querySelector('a[aria-label="Open Anvil on the wiki"]')
    expect(link).not.toBeNull()
    // Opening in a new tab is the whole point; losing target would silently
    // navigate away from the app.
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('href')).toBe('https://minecraft.wiki/w/Anvil')
    dispose()
  })

  it('renders no trailing element when none is given', () => {
    const host = document.createElement('div')
    document.body.append(host)

    const dispose = render(
      () =>
        MemoryRouter({
          children: Route({
            path: '/',
            component: () =>
              AppBar({ title: 'Anvil', leading: 'back', onLeadingClick: () => {} }),
          }),
        }),
      host,
    )

    expect(host.querySelector('header a')).toBeNull()
    dispose()
  })
})

describe('article card star', () => {
  it('stars and unstars without opening the article', () => {
    localStorage.clear()
    const item: FeedItem = {
      id: 'wikipedia:en:7',
      pageId: 7,
      title: 'Star Test Article',
      updatedAt: new Date(),
      summary: 'Body.',
    }
    const host = document.createElement('div')
    document.body.append(host)
    const dispose = render(
      () => MemoryRouter({ children: Route({ path: '/', component: () => ArticleCard({ item }) }) }),
      host,
    )

    const star = () => host.querySelector<HTMLButtonElement>('button[aria-pressed]')!
    expect(star().getAttribute('aria-pressed')).toBe('false')

    star().click()
    expect(star().getAttribute('aria-pressed')).toBe('true')
    expect(favoritesStore.isFavorite('wikipedia:en', 'Star Test Article')).toBe(true)

    star().click()
    expect(star().getAttribute('aria-pressed')).toBe('false')
    expect(favoritesStore.isFavorite('wikipedia:en', 'Star Test Article')).toBe(false)
    dispose()
  })
})

describe('favorites route', () => {
  it('shows an empty state, then starred articles', () => {
    favoritesStore.remove('wikipedia:en', 'Fav Route Article')
    const host = document.createElement('div')
    document.body.append(host)
    const dispose = render(
      () => MemoryRouter({ children: Route({ path: '/', component: FavoritesRoute }) }),
      host,
    )

    expect(host.querySelector('h1')?.textContent).toBe('Favorites')
    expect(favoritesStore.favorites()).toEqual([])
    expect(host.textContent).toContain('No favorites yet')

    favoritesStore.add({
      siteId: 'wikipedia:en',
      pageId: 9,
      title: 'Fav Route Article',
      updatedAt: new Date().toISOString(),
      summary: '',
    })
    expect(host.textContent).toContain('Fav Route Article')
    expect(host.textContent).not.toContain('No favorites yet')

    favoritesStore.remove('wikipedia:en', 'Fav Route Article')
    dispose()
  })

  it('is linked from the drawer', () => {
    const host = document.createElement('div')
    document.body.append(host)
    const dispose = render(
      () =>
        MemoryRouter({
          children: Route({
            path: '/',
            component: () => Drawer({ open: true, onClose: () => {}, onAbout: () => {} }),
          }),
        }),
      host,
    )
    expect(host.querySelector('nav a[href="/favorites"]')?.textContent?.trim()).toBe('Favorites')
    dispose()
  })
})

describe('article card summary states', () => {
  function renderCard(summary: string | undefined): { host: HTMLDivElement; dispose: () => void } {
    const card: FeedItem = {
      id: 'wikipedia:en:1',
      pageId: 1,
      title: 'Apple II (original)',
      updatedAt: new Date(Date.now() - 5 * 60 * 1000),
      summary,
      image: { url: 'https://upload.wikimedia.org/a.jpg', width: 800, height: 709 },
    }

    const host = document.createElement('div')
    document.body.append(host)
    const dispose = render(
      () =>
        MemoryRouter({
          children: Route({ path: '/', component: () => ArticleCard({ item: card }) }),
        }),
      host,
    )
    return { host, dispose }
  }

  it('shimmers while the summary is unknown', () => {
    const { host, dispose } = renderCard(undefined)
    expect(host.querySelector('[data-skeleton]')).not.toBeNull()
    expect(host.textContent).not.toContain('read more')
    dispose()
  })

  it('marks a hydrating card busy for assistive tech', () => {
    const { host, dispose } = renderCard(undefined)
    expect(host.querySelector('[aria-busy="true"]')).not.toBeNull()
    dispose()
  })

  it('shows the text once the summary arrives', () => {
    const { host, dispose } = renderCard('The Apple II is an 8-bit home computer.')
    expect(host.querySelector('[data-skeleton]')).toBeNull()
    expect(host.textContent).toContain('8-bit home computer')
    expect(host.textContent).toContain('… read more')
    dispose()
  })

  it('shows neither shimmer nor read-more when the wiki has no summary', () => {
    // A wiki without TextExtracts returns nothing; a bare "… read more"
    // floating over empty space would be worse than no description at all.
    const { host, dispose } = renderCard('')
    expect(host.querySelector('[data-skeleton]')).toBeNull()
    expect(host.textContent).not.toContain('read more')
    dispose()
  })

  it('still renders the title and image while shimmering', () => {
    const { host, dispose } = renderCard(undefined)
    expect(host.textContent).toContain('Apple II (original)')
    expect(host.querySelector('img')).not.toBeNull()
    dispose()
  })
})
