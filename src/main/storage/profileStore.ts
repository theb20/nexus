import { kvGet, kvSet } from '../db/db'
import { EMPTY_PROFILE } from '@shared/types/profile'
import type {
  ProfileContext,
  ContactInfo,
  ExperienceEntry,
  EducationEntry,
  CvInfo
} from '@shared/types/profile'

const KV_KEY = 'profile'

// Lazily hydrated on first real use - see settingsStore.ts for why eager
// module-load-time initialization is unsafe here (races app 'ready').
let data: ProfileContext | null = null

function load(): ProfileContext {
  if (!data) data = kvGet<ProfileContext>(KV_KEY, EMPTY_PROFILE)
  return data
}

function persist(): void {
  kvSet(KV_KEY, data)
}

export const profileStore = {
  get(): ProfileContext {
    return load()
  },

  setContact(contact: ContactInfo): void {
    data = { ...load(), contact }
    persist()
  },

  setExperience(experience: ExperienceEntry[]): void {
    data = { ...load(), experience }
    persist()
  },

  setEducation(education: EducationEntry[]): void {
    data = { ...load(), education }
    persist()
  },

  setSkills(skills: string[]): void {
    data = { ...load(), skills }
    persist()
  },

  setFreeTextNotes(notes: string): void {
    data = { ...load(), freeTextNotes: notes }
    persist()
  },

  setCv(cv: CvInfo | null): void {
    data = { ...load(), cv }
    persist()
  }
}
