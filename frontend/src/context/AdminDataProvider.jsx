import { useMemo, useState } from 'react'
import { AdminDataContext } from './adminDataContext'
import { initialVacancies } from '../data/adminMockData'

// Holds the admin mock data in memory so decisions made on one page
// (approve, deactivate) show up on the others.
export default function AdminDataProvider({ children }) {
  const [vacancies, setVacancies] = useState(initialVacancies)

  const value = useMemo(
    () => ({
      vacancies,

      deactivateVacancy(id) {
        setVacancies((list) =>
          list.map((v) => (v.id === id ? { ...v, status: 'Inactive' } : v)),
        )
      },
    }),
    [vacancies],
  )

  return (
    <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>
  )
}
