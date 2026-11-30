// The database stores the estimated duration as a whole number of minutes.
// Admins can type "2 hours", "90 minutes", "1.5 hours" or just "45" (minutes).

export function parseDuration(text) {
  const match = String(text ?? '')
    .trim()
    .toLowerCase()
    .match(/^(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)?$/)
  if (!match) return null
  const unit = match[2] ?? 'm'
  const minutes = Math.round(Number(match[1]) * (unit.startsWith('h') ? 60 : 1))
  return minutes > 0 && minutes <= 100000 ? minutes : null
}

export function formatDuration(minutes) {
  if (!minutes) return ''
  if (minutes % 60 === 0) {
    const hours = minutes / 60
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}`
  }
  return `${minutes} minutes`
}
