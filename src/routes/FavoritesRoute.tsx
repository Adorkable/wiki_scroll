import { For, Show } from 'solid-js'
import { useNavigate } from '@solidjs/router'
import AppBar from '../components/AppBar.tsx'
import ArticleCard from '../components/ArticleCard.tsx'
import { favoriteToFeedItem, favoritesStore } from '../feed/favoritesStore.ts'
import styles from './FavoritesRoute.module.css'

export default function FavoritesRoute() {
  const navigate = useNavigate()

  return (
    <>
      <AppBar title="Favorites" leading="back" onLeadingClick={() => navigate('/')} />

      <main class={styles.feed}>
        <Show when={favoritesStore.favorites().length === 0}>
          <div class={styles.emptyState}>
            <p>No favorites yet.</p>
            <p>Tap the star on any article to save it here.</p>
          </div>
        </Show>

        <For each={favoritesStore.favorites()}>
          {(favorite) => <ArticleCard item={favoriteToFeedItem(favorite)} />}
        </For>
      </main>
    </>
  )
}
