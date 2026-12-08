import ProfileLocationFields from './ProfileLocationFields'

const addressFields = [
  { key: 'unit', label: 'Unit or house number', maxLength: 30 },
  { key: 'street', label: 'Street and building', maxLength: 500 },
  { key: 'city', label: 'City or town', maxLength: 80 },
  { key: 'postcode', label: 'Postcode', maxLength: 5, inputMode: 'numeric', pattern: '[0-9]{5}' },
  { key: 'state', label: 'State' },
]

function readAddress(value) {
  const lines = value.split('\n')
  if (lines.at(-1) !== 'Country: Malaysia') return { street: value }

  const address = {}
  let lastKey = 'street'
  for (const line of lines.slice(0, -1)) {
    const field = addressFields.find(({ label }) => line.startsWith(`${label}: `))
    if (field) {
      lastKey = field.key
      address[lastKey] = line.slice(field.label.length + 2)
    } else if (address[lastKey]) {
      address[lastKey] += `\n${line}`
    }
  }
  return address
}

export default function MailingAddressFields({ value, onChange }) {
  const address = readAddress(value || '')

  function update(key, fieldValue) {
    const next = { ...address, [key]: fieldValue }
    const lines = addressFields.flatMap(({ key, label }) => {
      const text = next[key]
      return text?.trim() ? [`${label}: ${text}`] : []
    })
    onChange(lines.length ? [...lines, 'Country: Malaysia'].join('\n') : '')
  }

  return (
    <div className="js-form-grid">
      {addressFields.slice(0, -1).map(({ key, label, ...inputProps }) => (
        <label key={key}>
          {label}
          {key === 'street' ? (
            <textarea rows={2} maxLength={inputProps.maxLength} value={address[key] || ''}
              onChange={event => update(key, event.target.value)} />
          ) : (
            <input {...inputProps} value={address[key] || ''}
              onChange={event => {
                const value = event.target.value
                update(key, inputProps.inputMode === 'numeric' ? value.replace(/[^0-9]/g, '') : value)
              }} />
          )}
        </label>
      ))}
      <ProfileLocationFields location={address.state || ''}
        onChange={location => update('state', location.replace(/, Malaysia$/, ''))} />
    </div>
  )
}
