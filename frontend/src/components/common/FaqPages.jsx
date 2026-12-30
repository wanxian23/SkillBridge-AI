import { useState } from 'react'
import SupportPageArrows from './SupportPageArrows'

const pageSize = 6

export default function FaqPages({ items, children }) {
  const [page, setPage] = useState(1)
  const totalPages = Math.ceil(items.length / pageSize)
  if (!totalPages) return null

  const currentPage = Math.min(page, totalPages)
  const start = (currentPage - 1) * pageSize
  return (
    <>
      {children(items.slice(start, start + pageSize))}
      <SupportPageArrows label="FAQ" page={currentPage} totalPages={totalPages} onPageChange={setPage} />
    </>
  )
}
