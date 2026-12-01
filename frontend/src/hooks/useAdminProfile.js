import { useContext } from 'react'
import { AdminProfileContext } from '../context/adminProfileContext'

export function useAdminProfile() {
  const value = useContext(AdminProfileContext)
  if (!value) throw new Error('useAdminProfile must be used inside AdminProfileProvider')
  return value
}
