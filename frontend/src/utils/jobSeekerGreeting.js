const kualaLumpurHour = new Intl.DateTimeFormat('en-MY', {
  timeZone: 'Asia/Kuala_Lumpur',
  hour: 'numeric',
  hourCycle: 'h23',
})

export function jobSeekerGreeting(now = new Date()) {
  const hour = Number(kualaLumpurHour.format(now))
  if (hour < 6 || hour >= 19) return 'Good night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}
