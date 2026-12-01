import { useEffect, useState } from 'react'

// Loads data with `loader(arg, signal)` and returns
//   { status: 'loading' } | { status: 'ready', data } | { status: 'error', error }.
// Pass a module-level loader (stable reference). Change `arg` or `reloadToken` to load again.
export default function useApiLoad(loader, arg, reloadToken = 0) {
  const [result, setResult] = useState(null)
  const key = `${reloadToken}:${arg ?? ''}`

  useEffect(() => {
    const controller = new AbortController()
    loader(arg, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ key, data })
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ key, error })
      },
    )
    return () => controller.abort()
  }, [loader, arg, key])

  if (!result || result.key !== key) return { status: 'loading' }
  if (result.error) return { status: 'error', error: result.error }
  return { status: 'ready', data: result.data }
}
