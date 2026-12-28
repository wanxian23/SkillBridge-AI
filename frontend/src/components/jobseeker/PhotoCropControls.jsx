import { useEffect, useRef, useState } from 'react'
import { drawPhotoCrop } from '../../utils/photoCrop'

export default function PhotoCropControls({ source, crop, onChange }) {
  const canvas = useRef(null)
  const [image, setImage] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!source) return
    let active = true
    const photo = new Image()
    photo.onload = () => { if (active) { setImage(photo); setFailed(false) } }
    photo.onerror = () => { if (active) { setImage(null); setFailed(true) } }
    photo.src = source
    return () => { active = false }
  }, [source])

  useEffect(() => {
    if (canvas.current && image?.src === new URL(source, window.location.href).href) {
      drawPhotoCrop(canvas.current, image, crop)
    }
  }, [source, image, crop])

  if (!source) return null

  return (
    <>
      <div className="js-photo-crop-preview">
        <canvas ref={canvas} width="512" height="512" role="img" aria-label="Square crop preview" />
      </div>
      {failed && <p role="alert">Could not preview this photo. Choose another image.</p>}
      <fieldset className="js-photo-crop-controls">
        <legend>Crop photo</legend>
        <label>
          Zoom
          <input type="range" min="1" max="3" step="0.05" value={crop.zoom}
            onChange={event => onChange({ ...crop, zoom: Number(event.target.value) })} />
        </label>
        <label>
          Horizontal position
          <input type="range" min="0" max="100" value={crop.x}
            onChange={event => onChange({ ...crop, x: Number(event.target.value) })} />
        </label>
        <label>
          Vertical position
          <input type="range" min="0" max="100" value={crop.y}
            onChange={event => onChange({ ...crop, y: Number(event.target.value) })} />
        </label>
      </fieldset>
    </>
  )
}
