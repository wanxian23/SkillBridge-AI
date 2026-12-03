import { useEffect, useState } from 'react'
import { getCurrentUser } from '../services/auth'

export default function useSessionCheck() {
  const [result, setResult] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getCurrentUser(controller.signal).then(
      user => { if (!controller.signal.aborted) setResult({ user }) },
      error => {
        if (!controller.signal.aborted) setResult({ status: error.response?.status })
      },
    )
    return () => controller.abort()
  }, [])

  return result
}
