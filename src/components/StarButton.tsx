interface StarButtonProps {
  starred: boolean
  /** The article's title, so screen readers announce what is being starred. */
  title: string
  onToggle: () => void
  class?: string
}

export default function StarButton(props: StarButtonProps) {
  return (
    <button
      type="button"
      class={props.class}
      aria-pressed={props.starred}
      aria-label={props.starred ? `Remove ${props.title} from favorites` : `Add ${props.title} to favorites`}
      title={props.starred ? 'Remove from favorites' : 'Add to favorites'}
      onClick={(event) => {
        // Cards are themselves buttons that open the article; starring must not.
        event.stopPropagation()
        props.onToggle()
      }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.85L12 16.9l-5.25 2.75 1-5.85L3.5 9.7l5.9-.9z"
          fill={props.starred ? 'currentColor' : 'none'}
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  )
}
