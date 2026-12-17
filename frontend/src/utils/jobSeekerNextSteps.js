export function vacancySkillGaps(match) {
  const gaps = match.skills.filter((skill) => skill.status !== 'MET')
  return [...gaps.filter((skill) => skill.mandatory), ...gaps.filter((skill) => !skill.mandatory)]
}

export function vacancyNextSteps(match) {
  return vacancySkillGaps(match)
    .map((skill) => ({
      id: skill.skillId,
      name: skill.name,
      instruction: skill.status === 'BELOW_REQUIRED'
        ? `Practise ${skill.name} at the ${skill.requiredProficiency.toLowerCase()} level and save a work sample that demonstrates it.`
        : `If you already use ${skill.name}, add an example to your profile. Otherwise, practise it and document what you can do.`,
    }))
}

export function vacancyRecommendation(match, steps) {
  const unresolvedCategory = match.categories.find((category) => category.name !== 'SKILLS' &&
    category.status !== 'NOT_APPLICABLE' && category.earnedPoints < category.weight)
  if (steps.length > 0) {
    return `Start with ${steps[0].name}. Review your skill gaps before choosing what to practise or document.`
  }
  if (unresolvedCategory?.name === 'EDUCATION') {
    return 'Review the education requirement and add any completed qualification that is missing from your profile before applying.'
  }
  if (unresolvedCategory?.name === 'EXPERIENCE') {
    return 'Review the experience requirement and make sure your relevant roles and dates are documented before applying.'
  }
  if (match.status === 'UNAVAILABLE') {
    return 'Review the vacancy description and tailor your resume to the role before applying.'
  }
  return 'Your saved profile covers the scored requirements. Review the vacancy and choose the resume that best demonstrates your relevant experience.'
}
