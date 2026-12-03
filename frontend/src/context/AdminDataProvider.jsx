import { useMemo, useState } from 'react'
import { AdminDataContext } from './adminDataContext'
import {
  APPROVAL_NOTE,
  initialCompanies,
  initialVacancies,
} from '../data/adminMockData'

function formatToday() {
  return new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Holds the admin mock data in memory so decisions made on one page
// (approve, deactivate) show up on the others.
export default function AdminDataProvider({ children }) {
  const [companies, setCompanies] = useState(initialCompanies)
  const [vacancies, setVacancies] = useState(initialVacancies)

  const value = useMemo(
    () => ({
      companies,
      vacancies,

      decideCompany(id, decision, reason = '') {
        const date = formatToday()
        const note = decision === 'Approved' ? APPROVAL_NOTE : reason
        setCompanies((list) =>
          list.map((c) =>
            c.id === id
              ? {
                  ...c,
                  status: decision,
                  reason,
                  history: [
                    { date, actor: 'Administrator', decision, note },
                    ...c.history,
                  ],
                }
              : c,
          ),
        )
      },

      deactivateVacancy(id) {
        setVacancies((list) =>
          list.map((v) => (v.id === id ? { ...v, status: 'Inactive' } : v)),
        )
      },
    }),
    [companies, vacancies],
  )

  return (
    <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>
  )
}
