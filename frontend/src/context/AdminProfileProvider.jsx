import { useMemo, useState } from 'react'
import { AdminProfileContext } from './adminProfileContext'
import useApiLoad from '../hooks/useApiLoad'
import { getAdminProfile } from '../services/adminApi'

// Loads the signed-in administrator's profile once so the sidebar, page headings
// and the profile pages all show the same details.
export default function AdminProfileProvider({ children }) {
  const [reloadToken, setReloadToken] = useState(0)
  const [saved, setSaved] = useState(null)
  const load = useApiLoad(getAdminProfile, undefined, reloadToken)

  const value = useMemo(() => {
    const profile = saved ?? (load.status === 'ready' ? load.data : null)
    return {
      profile,
      status: profile ? 'ready' : load.status,
      error: load.status === 'error' ? load.error : null,
      // Call after a successful save so every page shows the new details.
      setProfile: setSaved,
      reload: () => {
        setSaved(null)
        setReloadToken((n) => n + 1)
      },
    }
  }, [saved, load])

  return <AdminProfileContext.Provider value={value}>{children}</AdminProfileContext.Provider>
}
