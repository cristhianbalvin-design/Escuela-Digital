import type { Json } from '@/lib/supabase/database.types'

/** Solo acepta enlaces HTTPS de archivos de Drive; nunca inserta URLs arbitrarias. */
export function drivePreviewUrl(value: string): string | null {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || url.hostname !== 'drive.google.com' ||
      url.username || url.password || url.port) return null
    const match = url.pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]+)(?:\/(?:view|preview))?\/?$/)
    const id = match?.[1] ?? (url.pathname === '/open' ? url.searchParams.get('id') : null)
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) return null
    const preview = new URL(`https://drive.google.com/file/d/${id}/preview`)
    const resourceKey = url.searchParams.get('resourcekey')
    if (resourceKey && /^[a-zA-Z0-9_-]+$/.test(resourceKey)) {
      preview.searchParams.set('resourcekey', resourceKey)
    }
    return preview.toString()
  } catch {
    return null
  }
}

export function LessonContent({ content }: { content: Json }) {
  if (content && typeof content === 'object' && !Array.isArray(content) &&
    typeof content.text === 'string') {
    const video = typeof content.drive_video_url === 'string'
      ? drivePreviewUrl(content.drive_video_url) : null
    return (
      <div className="grid gap-4">
        {content.text && <div className="whitespace-pre-wrap text-sm">{content.text}</div>}
        {video && <iframe title="Video de la sesión" src={video}
          className="aspect-video w-full rounded-control border border-border"
          allow="autoplay; fullscreen" allowFullScreen />}
      </div>
    )
  }

  return (
    <pre className="overflow-auto whitespace-pre-wrap text-sm">
      {JSON.stringify(content, null, 2)}
    </pre>
  )
}
