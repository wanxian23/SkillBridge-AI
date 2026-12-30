import { useId } from 'react'
import { malaysianInstitutions } from '../../data/malaysianInstitutions'

export default function InstitutionInput(props) {
  const listId = useId()
  return (
    <>
      <input {...props} list={listId} autoComplete="off" placeholder="Search or enter an institution" />
      <datalist id={listId}>
        {malaysianInstitutions.map(institution => <option key={institution} value={institution} />)}
      </datalist>
    </>
  )
}
