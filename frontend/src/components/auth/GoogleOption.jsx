import { useEffect, useRef, useState } from 'react'

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim()
let googleScript

function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  if (!googleScript) {
    googleScript = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.onload = () => {
        const google = window.google?.accounts?.id
        if (google) resolve(google)
        else reject(new Error('Google Identity Services is unavailable.'))
      }
      script.onerror = () => reject(new Error('Could not load Google sign-in.'))
      document.head.append(script)
    }).catch(error => {
      googleScript = undefined
      throw error
    })
  }
  return googleScript
}

export default function GoogleOption({ signup = false, showDivider = true, onCredential }) {
  const button = useRef(null)
  const callback = useRef(onCredential)
  const [error, setError] = useState('')

  useEffect(() => { callback.current = onCredential }, [onCredential])
  useEffect(() => {
    if (!googleClientId) return
    let active = true
    const container = button.current
    let observer
    loadGoogle().then(google => {
      if (!active) return
      google.initialize({
        client_id: googleClientId,
        callback: ({ credential }) => {
          if (active && credential) callback.current(credential)
        },
      })
      let lastWidth
      function renderButton() {
        const width = Math.min(container.clientWidth, 400)
        if (!width || width === lastWidth) return
        lastWidth = width
        container.replaceChildren()
        google.renderButton(container, {
          theme: 'outline', size: 'large', text: signup ? 'signup_with' : 'signin_with',
          logo_alignment: 'center', width,
        })
      }
      renderButton()
      observer = new ResizeObserver(renderButton)
      observer.observe(container)
    }).catch(err => { if (active) setError(err.message) })
    return () => {
      active = false
      observer?.disconnect()
      container.replaceChildren()
    }
  }, [signup])

  return (
    <>
      {showDivider && <div className="auth-divider"><span>or continue with Google</span></div>}
      {googleClientId
        ? <div ref={button} className="auth-google-slot" />
        : <p className="auth-hint">Google sign-in is unavailable until a Google client ID is configured.</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
    </>
  )
}
