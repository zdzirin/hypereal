import { useImage, type Quality } from '../images'
import type { Work } from '../../shared/museum'
export function Art({
  work,
  quality = 'small',
  eager = false,
}: {
  work: Work
  quality?: Quality
  eager?: boolean
}) {
  const url = useImage(work, quality)
  return (
    <img
      src={url}
      alt={work.alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      style={{ aspectRatio: work.ratio }}
    />
  )
}
