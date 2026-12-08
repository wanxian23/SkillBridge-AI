const states = [
  'Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Perak',
  'Perlis', 'Pulau Pinang', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu',
]
const federalTerritories = ['Kuala Lumpur', 'Labuan', 'Putrajaya']

export default function ProfileLocationFields({ location, onChange }) {
  const savedState = location.trim().replace(/,\s*Malaysia$/i, '')
  const state = [...states, ...federalTerritories].find(
    option => option.toLowerCase() === savedState.toLowerCase(),
  ) || ''

  return (
    <>
      <label>
        State
        <select value={state} onChange={event => {
          const selection = event.target.value
          onChange(selection ? `${selection}, Malaysia` : '')
        }}>
          <option value="">Select a state or federal territory</option>
          <optgroup label="States">
            {states.map(option => <option key={option}>{option}</option>)}
          </optgroup>
          <optgroup label="Federal territories">
            {federalTerritories.map(option => <option key={option}>{option}</option>)}
          </optgroup>
        </select>
        {location && !state && <small>Saved location: {location}</small>}
      </label>
      <label>
        Country
        <input value="Malaysia" readOnly />
      </label>
    </>
  )
}
