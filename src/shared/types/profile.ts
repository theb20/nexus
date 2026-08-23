export interface ContactInfo {
  fullName: string
  email: string
  phone: string
  location: string
}

export interface ExperienceEntry {
  id: string
  title: string
  company: string
  startDate: string
  endDate: string
  description: string
}

export interface EducationEntry {
  id: string
  school: string
  degree: string
  year: string
}

export interface CvInfo {
  fileName: string
  rawText: string
  uploadedAt: string
}

export interface ProfileContext {
  contact: ContactInfo
  experience: ExperienceEntry[]
  education: EducationEntry[]
  skills: string[]
  freeTextNotes: string
  cv: CvInfo | null
}

export interface ExtractedCvProfile {
  contact: ContactInfo
  experience: ExperienceEntry[]
  education: EducationEntry[]
  skills: string[]
}

export const EMPTY_PROFILE: ProfileContext = {
  contact: { fullName: '', email: '', phone: '', location: '' },
  experience: [],
  education: [],
  skills: [],
  freeTextNotes: '',
  cv: null
}
