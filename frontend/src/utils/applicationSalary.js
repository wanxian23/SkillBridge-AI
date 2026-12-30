export function parseApplicationSalary({ min, max, period }) {
  if (!min && !max) return {}
  const validAmount = value => /^\d{1,8}(\.\d{1,2})?$/.test(value) && Number(value) > 0
  if (!validAmount(min) || (max && !validAmount(max))) {
    return { error: 'Enter a positive amount with up to two decimal places. Leave the maximum blank for a single amount.' }
  }
  if (max && Number(max) < Number(min)) return { error: 'The maximum must be at least the minimum.' }
  return { expectedSalary: { min: Number(min), max: Number(max || min), period } }
}

export function formatApplicationSalary(salary, currency = 'MYR') {
  const money = new Intl.NumberFormat('en-MY', {
    style: 'currency', currency: /^[A-Z]{3}$/.test(currency ?? '') ? currency : 'MYR',
    minimumFractionDigits: 0, maximumFractionDigits: 2,
  })
  const range = salary.min === salary.max ? money.format(salary.min) : `${money.format(salary.min)} – ${money.format(salary.max)}`
  const period = { WEEK: 'week', MONTH: 'month', YEAR: 'year' }[salary.period] ?? 'month'
  return `${range} per ${period}`
}
