// The database stores the estimated duration as a whole number of minutes.
// Accept mixed units, single units, and bare minute counts.

export function parseDuration(text) {
  const input = String(text ?? '').trim().toLowerCase()
  const mixed = input.match(/^(\d+)\s*(?:h|hrs?|hours?)\s*(\d+)\s*(?:m|mins?|minutes?)$/)
  const single = input.match(/^(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)?$/)
  if (!mixed && !single) return null
  const minutes = mixed
    ? Number(mixed[1]) * 60 + Number(mixed[2])
    : Math.round(Number(single[1]) * (single[2]?.startsWith('h') ? 60 : 1))
  return minutes > 0 && minutes <= 100000 ? minutes : null
}

export function formatDuration(minutes) {
  if (!minutes) return ''
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  const hourText = hours ? `${hours} ${hours === 1 ? 'hour' : 'hours'}` : ''
  const minuteText = remainder ? `${remainder} ${remainder === 1 ? 'minute' : 'minutes'}` : ''
  return [hourText, minuteText].filter(Boolean).join(' ')
}
