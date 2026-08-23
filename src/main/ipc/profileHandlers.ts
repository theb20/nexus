import { ipcMain, dialog } from 'electron'
import { profileStore } from '../storage/profileStore'
import { parseCv } from '../cv/cvParser'
import { getActiveLlmProvider } from '../llm/providerFactory'
import { basename } from 'node:path'
import type { ContactInfo, ExperienceEntry, EducationEntry } from '@shared/types/profile'

export function registerProfileHandlers(): void {
  ipcMain.handle('profile:get', () => profileStore.get())

  ipcMain.handle('profile:setContact', (_e, contact: ContactInfo) => {
    profileStore.setContact(contact)
    return profileStore.get()
  })

  ipcMain.handle('profile:setExperience', (_e, experience: ExperienceEntry[]) => {
    profileStore.setExperience(experience)
    return profileStore.get()
  })

  ipcMain.handle('profile:setEducation', (_e, education: EducationEntry[]) => {
    profileStore.setEducation(education)
    return profileStore.get()
  })

  ipcMain.handle('profile:setSkills', (_e, skills: string[]) => {
    profileStore.setSkills(skills)
    return profileStore.get()
  })

  ipcMain.handle('profile:setFreeTextNotes', (_e, notes: string) => {
    profileStore.setFreeTextNotes(notes)
    return profileStore.get()
  })

  ipcMain.handle('profile:setCvText', (_e, rawText: string) => {
    const current = profileStore.get().cv
    if (!current) return profileStore.get()
    profileStore.setCv({ ...current, rawText })
    return profileStore.get()
  })

  ipcMain.handle('profile:clearCv', () => {
    profileStore.setCv(null)
    return profileStore.get()
  })

  ipcMain.handle('profile:uploadCv', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Importer un CV',
      properties: ['openFile'],
      filters: [{ name: 'CV', extensions: ['pdf', 'docx'] }]
    })
    if (result.canceled || result.filePaths.length === 0) return profileStore.get()

    const filePath = result.filePaths[0]
    const rawText = await parseCv(filePath)
    profileStore.setCv({
      fileName: basename(filePath),
      rawText,
      uploadedAt: new Date().toISOString()
    })

    // Auto-fill the structured profile from the CV text so the user
    // doesn't have to re-type what's already on their CV. Requires an LLM
    // provider to be configured - if none is set up yet, the CV text is
    // still saved above, just without auto-fill; surface the reason so the
    // UI can tell the user rather than failing silently.
    try {
      const provider = getActiveLlmProvider()
      const extracted = await provider.extractCvProfile(rawText)
      profileStore.setContact(extracted.contact)
      profileStore.setExperience(extracted.experience)
      profileStore.setEducation(extracted.education)
      profileStore.setSkills(extracted.skills)
    } catch (err) {
      return {
        profile: profileStore.get(),
        autoFillError: err instanceof Error ? err.message : String(err)
      }
    }

    return { profile: profileStore.get(), autoFillError: null }
  })
}
