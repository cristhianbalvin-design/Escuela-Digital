import { useState } from 'react'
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
  const [reload, setReload] = useState(0)
  if (content && typeof content === 'object' && !Array.isArray(content) &&
    typeof content.text === 'string') {
    const video = typeof content.drive_video_url === 'string'
      ? drivePreviewUrl(content.drive_video_url) : null
    return (
      <div className="grid gap-4">
        {content.text && <div className="whitespace-pre-wrap text-sm">{content.text}</div>}
        {video && <div className="grid min-w-0 gap-2">
          <iframe key={`${video}:${reload}`} title="Video de la sesión" src={video}
            className="aspect-video min-h-[240px] w-full min-w-0 rounded-control sm:min-h-0 border border-border"
            allow="autoplay; fullscreen" allowFullScreen />
          <details className="rounded-control border border-border p-3 text-sm text-text-muted">
            <summary className="cursor-pointer font-medium text-text">¿No puedes reproducir el video?</summary>
            <p className="mt-2">Verifica que estés usando la misma cuenta de Google a la que tu escuela compartió el archivo. Si Drive indica que está en spam, revisa el aviso y márcalo como «No es spam» solo si reconoces la grabación de tu escuela. Si el problema persiste, contacta con tu docente.</p>
            <button type="button" onClick={() => setReload((value) => value + 1)} className="mt-2 min-h-11 rounded-control border border-border px-3 font-semibold text-brand">Recargar video</button>
          </details>
        </div>}
      </div>
    )
  }

  return (
    <pre className="overflow-auto whitespace-pre-wrap text-sm">
      {JSON.stringify(content, null, 2)}
    </pre>
  )
}

