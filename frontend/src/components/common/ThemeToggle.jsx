import { useEffect, useRef, useState } from 'react'
import './ThemeToggle.css'

const STORAGE_KEY = 'skillbridge-color-mode'

function readSavedMode() {
  return window.localStorage.getItem(STORAGE_KEY) === 'dark'
}

export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(readSavedMode)
  const hasMounted = useRef(false)

  useEffect(() => {
    const root = document.documentElement

    if (hasMounted.current) {
      root.classList.add('theme-changing')
    }

    root.dataset.colorMode = isDark ? 'dark' : 'light'
    const favicon = document.querySelector('link[rel="icon"]')
    if (favicon) {
      favicon.href = `${import.meta.env.BASE_URL}${isDark ? 'skillbridge-ai-dark.svg' : 'skillbridge-ai.svg'}`
    }
    window.localStorage.setItem(STORAGE_KEY, isDark ? 'dark' : 'light')
    hasMounted.current = true

    if (!root.classList.contains('theme-changing')) return undefined

    const transitionTimeout = window.setTimeout(() => {
      root.classList.remove('theme-changing')
    }, 700)

    return () => window.clearTimeout(transitionTimeout)
  }, [isDark])

  const nextMode = isDark ? 'light' : 'dark'

  return (
    <button
      className={`theme-toggle ${isDark ? 'is-dark' : 'is-light'}`}
      type="button"
      aria-label={`Switch to ${nextMode} mode`}
      aria-pressed={isDark}
      data-tooltip={`Switch to ${nextMode} mode`}
      onClick={() => setIsDark(current => !current)}
    >
      {isDark ? (
        <svg key="sun" viewBox="0 0 24 24" aria-hidden="true">
          <g className="theme-toggle__symbol">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
          </g>
        </svg>
      ) : (
        <svg key="moon" viewBox="0 0 24 24" aria-hidden="true">
          <g className="theme-toggle__symbol">
            <path d="M20.2 15.2A8.5 8.5 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z" />
          </g>
        </svg>
      )}
    </button>
  )
}
