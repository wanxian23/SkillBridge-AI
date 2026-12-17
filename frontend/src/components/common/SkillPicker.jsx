import { useId, useState } from 'react'
import '../../styles/skillPicker.css'

export default function SkillPicker({
  options, selectedIds, error, onChange, onCreate, required = false,
  emptyMessage = 'No skills are available.',
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const selected = new Set(selectedIds)
  const labels = new Map(options.map(({ value, label }) => [value, label]))
  const available = options.filter(({ value }) => !selected.has(value))
  const name = query.trim()
  const search = name.toLowerCase()
  const matches = available.filter(({ label }) =>
    label.toLowerCase().includes(search),
  )
  if (onCreate && name && name.length <= 200 &&
    !options.some(option => (option.name ?? option.label).toLowerCase() === search)) {
    matches.push({ value: name, label: `Create “${name}”`, create: true })
  }

  function close() {
    setOpen(false)
    setQuery('')
    setActiveIndex(-1)
  }

  function add(option) {
    if (option.create) onCreate(option.value)
    else onChange([...selectedIds, option.value])
    close()
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      if (!matches.length) return
      const nextIndex = event.key === 'ArrowDown'
        ? Math.min(activeIndex + 1, matches.length - 1)
        : activeIndex < 0 ? matches.length - 1 : Math.max(activeIndex - 1, 0)
      setActiveIndex(nextIndex)
      return
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      close()
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if (open && matches[activeIndex]) add(matches[activeIndex])
    }
  }

  return (
    <div className="adm-field skill-picker">
      <label htmlFor={id}>Skills{required ? ' *' : ''}</label>
      <div className="adm-resource-skill-search">
        <input
          id={id}
          className="adm-input"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-options`}
          aria-activedescendant={open && matches[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || (!options.length && !onCreate) ? `${id}-help` : undefined}
          autoComplete="off"
          placeholder="Search skills by name or category"
          disabled={!options.length && !onCreate}
          value={query}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={close}
          onChange={(event) => {
            setQuery(event.target.value)
            setOpen(true)
            setActiveIndex(-1)
          }}
          onKeyDown={handleKeyDown}
        />
        <div className="adm-resource-skill-menu" hidden={!open}>
          <ul id={`${id}-options`} role="listbox" aria-label="Available skills">
            {open && matches.map((option, index) => (
              <li
                key={option.create ? `create:${option.value}` : option.value}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                ref={index === activeIndex ? (element) => element?.scrollIntoView({ block: 'nearest' }) : undefined}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => add(option)}
              >
                {option.label}
              </li>
            ))}
          </ul>
          {open && !matches.length && (
            <p role="status">{available.length ? 'No matching skills.' : 'All skills are selected.'}</p>
          )}
        </div>
      </div>
      {(error || (!options.length && !onCreate)) && (
        <p id={`${id}-help`} className={error ? 'adm-field-error' : 'adm-note'}>
          {error || emptyMessage}
        </p>
      )}
      {selectedIds.length > 0 && (
        <ul className="adm-resource-selected-skills" aria-label="Selected skills">
          {selectedIds.map((value) => {
            const label = labels.get(value) ?? value
            return (
              <li key={value}>
                <span>{label}</span>
                <button
                  type="button"
                  aria-label={`Remove ${label}`}
                  onClick={() => onChange(selectedIds.filter((id) => id !== value))}
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
