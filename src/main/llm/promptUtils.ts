import type { ProfileContext } from '@shared/types/profile'

export function buildProfileSummary(profile: ProfileContext): string {
  const parts: string[] = []

  const { fullName, email, phone, location } = profile.contact
  if (fullName || email || phone || location) {
    parts.push(
      `Coordonnées : ${[fullName, email, phone, location].filter(Boolean).join(' | ')}`
    )
  }

  if (profile.experience.length > 0) {
    parts.push(
      'Expériences :\n' +
        profile.experience
          .map(
            (e) =>
              `- ${e.title} chez ${e.company} (${e.startDate} - ${e.endDate || 'présent'}) : ${e.description}`
          )
          .join('\n')
    )
  }

  if (profile.education.length > 0) {
    parts.push(
      'Formation :\n' +
        profile.education.map((e) => `- ${e.degree}, ${e.school} (${e.year})`).join('\n')
    )
  }

  if (profile.skills.length > 0) {
    parts.push(`Compétences : ${profile.skills.join(', ')}`)
  }

  if (profile.freeTextNotes) {
    parts.push(`Notes libres : ${profile.freeTextNotes}`)
  }

  if (profile.cv?.rawText) {
    parts.push(`Texte du CV (${profile.cv.fileName}) :\n${profile.cv.rawText}`)
  }

  return parts.length > 0 ? parts.join('\n\n') : '(aucune information fournie)'
}
