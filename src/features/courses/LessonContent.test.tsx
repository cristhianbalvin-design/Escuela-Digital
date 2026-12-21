import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { drivePreviewUrl, LessonContent } from './LessonContent'

describe('LessonContent', () => {
  it('muestra content.text como texto y conserva los saltos de línea', () => {
    render(<LessonContent content={{ text: 'Primera línea\nSegunda línea', format: 'plain' }} />)
    const content = screen.getByText('Primera línea\nSegunda línea', {
      normalizer: (text) => text,
    })
    expect(content).toHaveClass('whitespace-pre-wrap')
    expect(content).not.toHaveTextContent('"text"')
  })

  it('mantiene JSON de solo lectura para otras formas de contenido', () => {
    render(<LessonContent content={{ url: 'https://example.com' }} />)
    expect(screen.getByText(/"url": "https:\/\/example.com"/)).toBeInTheDocument()
  })
})

describe('Google Drive en lecciones', () => {
  it('convierte un enlace de Drive a vista previa y conserva la clave de recurso', () => {
    expect(drivePreviewUrl('https://drive.google.com/file/d/abc-123/view?resourcekey=key_1'))
      .toBe('https://drive.google.com/file/d/abc-123/preview?resourcekey=key_1')
  })

  it('rechaza dominios, esquemas y rutas ajenas a archivos de Drive', () => {
    expect(drivePreviewUrl('https://drive.google.com.evil.test/file/d/abc/view')).toBeNull()
    expect(drivePreviewUrl('http://drive.google.com/file/d/abc/view')).toBeNull()
    expect(drivePreviewUrl('https://drive.google.com/drive/folders/abc')).toBeNull()
  })

  it('muestra el texto y el reproductor para un enlace válido', () => {
    render(<LessonContent content={{ text: 'Clase 1', drive_video_url: 'https://drive.google.com/file/d/abc/view' }} />)
    expect(screen.getByText('Clase 1')).toBeInTheDocument()
    expect(screen.getByTitle('Video de la sesión')).toHaveAttribute('src', 'https://drive.google.com/file/d/abc/preview')
  })

  it('no inserta reproductores para enlaces externos', () => {
    render(<LessonContent content={{ text: 'Clase 1', drive_video_url: 'https://evil.test/' }} />)
    expect(screen.queryByTitle('Video de la sesión')).not.toBeInTheDocument()
  })
})
