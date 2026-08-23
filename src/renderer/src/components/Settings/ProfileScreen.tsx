import { useEffect, useState } from 'react'
import type {
  ProfileContext,
  ContactInfo,
  ExperienceEntry,
  EducationEntry
} from '@shared/types/profile'

let nextLocalId = 1
function localId(): string {
  return `local-${nextLocalId++}`
}

const EMPTY_EXPERIENCE: Omit<ExperienceEntry, 'id'> = {
  title: '',
  company: '',
  startDate: '',
  endDate: '',
  description: ''
}

const EMPTY_EDUCATION: Omit<EducationEntry, 'id'> = { school: '', degree: '', year: '' }

export function ProfileScreen() {
  const [profile, setProfile] = useState<ProfileContext | null>(null)
  const [skillsText, setSkillsText] = useState('')
  const [cvText, setCvText] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    window.nexus.profile.get().then((p) => {
      setProfile(p)
      setSkillsText(p.skills.join(', '))
      setCvText(p.cv?.rawText ?? '')
    })
  }, [])

  if (!profile) return <div className="settings">Chargement…</div>

  const flash = (msg: string): void => {
    setStatus(msg)
    setTimeout(() => setStatus(null), 2000)
  }

  const saveContact = async (contact: ContactInfo): Promise<void> => {
    setProfile(await window.nexus.profile.setContact(contact))
    flash('Coordonnées enregistrées ✓')
  }

  const saveExperience = async (experience: ExperienceEntry[]): Promise<void> => {
    setProfile(await window.nexus.profile.setExperience(experience))
  }

  const saveEducation = async (education: EducationEntry[]): Promise<void> => {
    setProfile(await window.nexus.profile.setEducation(education))
  }

  return (
    <div className="settings">
      <h2>Profil</h2>

      <section className="profile__section">
        <h3>Coordonnées</h3>
        {(['fullName', 'email', 'phone', 'location'] as const).map((field) => (
          <input
            key={field}
            className="profile__input"
            placeholder={
              { fullName: 'Nom complet', email: 'Email', phone: 'Téléphone', location: 'Ville' }[
                field
              ]
            }
            value={profile.contact[field]}
            onChange={(e) =>
              setProfile({ ...profile, contact: { ...profile.contact, [field]: e.target.value } })
            }
            onBlur={() => saveContact(profile.contact)}
          />
        ))}
      </section>

      <section className="profile__section">
        <h3>Expériences</h3>
        {profile.experience.map((exp, idx) => (
          <div key={exp.id} className="profile__entry">
            <div className="profile__entry-row">
              <input
                className="profile__input"
                placeholder="Intitulé du poste"
                value={exp.title}
                onChange={(e) => {
                  const next = [...profile.experience]
                  next[idx] = { ...exp, title: e.target.value }
                  setProfile({ ...profile, experience: next })
                }}
                onBlur={() => saveExperience(profile.experience)}
              />
              <input
                className="profile__input"
                placeholder="Entreprise"
                value={exp.company}
                onChange={(e) => {
                  const next = [...profile.experience]
                  next[idx] = { ...exp, company: e.target.value }
                  setProfile({ ...profile, experience: next })
                }}
                onBlur={() => saveExperience(profile.experience)}
              />
            </div>
            <div className="profile__entry-row">
              <input
                className="profile__input"
                placeholder="Début (ex: 2022)"
                value={exp.startDate}
                onChange={(e) => {
                  const next = [...profile.experience]
                  next[idx] = { ...exp, startDate: e.target.value }
                  setProfile({ ...profile, experience: next })
                }}
                onBlur={() => saveExperience(profile.experience)}
              />
              <input
                className="profile__input"
                placeholder="Fin (vide = actuel)"
                value={exp.endDate}
                onChange={(e) => {
                  const next = [...profile.experience]
                  next[idx] = { ...exp, endDate: e.target.value }
                  setProfile({ ...profile, experience: next })
                }}
                onBlur={() => saveExperience(profile.experience)}
              />
            </div>
            <textarea
              className="profile__input"
              placeholder="Description des missions"
              rows={2}
              value={exp.description}
              onChange={(e) => {
                const next = [...profile.experience]
                next[idx] = { ...exp, description: e.target.value }
                setProfile({ ...profile, experience: next })
              }}
              onBlur={() => saveExperience(profile.experience)}
            />
            <button
              type="button"
              onClick={() =>
                saveExperience(profile.experience.filter((_, i) => i !== idx))
              }
            >
              Supprimer
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setProfile({
              ...profile,
              experience: [...profile.experience, { id: localId(), ...EMPTY_EXPERIENCE }]
            })
          }
        >
          + Ajouter une expérience
        </button>
      </section>

      <section className="profile__section">
        <h3>Formation</h3>
        {profile.education.map((edu, idx) => (
          <div key={edu.id} className="profile__entry">
            <div className="profile__entry-row">
              <input
                className="profile__input"
                placeholder="Diplôme"
                value={edu.degree}
                onChange={(e) => {
                  const next = [...profile.education]
                  next[idx] = { ...edu, degree: e.target.value }
                  setProfile({ ...profile, education: next })
                }}
                onBlur={() => saveEducation(profile.education)}
              />
              <input
                className="profile__input"
                placeholder="Établissement"
                value={edu.school}
                onChange={(e) => {
                  const next = [...profile.education]
                  next[idx] = { ...edu, school: e.target.value }
                  setProfile({ ...profile, education: next })
                }}
                onBlur={() => saveEducation(profile.education)}
              />
              <input
                className="profile__input profile__input--narrow"
                placeholder="Année"
                value={edu.year}
                onChange={(e) => {
                  const next = [...profile.education]
                  next[idx] = { ...edu, year: e.target.value }
                  setProfile({ ...profile, education: next })
                }}
                onBlur={() => saveEducation(profile.education)}
              />
            </div>
            <button
              type="button"
              onClick={() => saveEducation(profile.education.filter((_, i) => i !== idx))}
            >
              Supprimer
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setProfile({
              ...profile,
              education: [...profile.education, { id: localId(), ...EMPTY_EDUCATION }]
            })
          }
        >
          + Ajouter une formation
        </button>
      </section>

      <section className="profile__section">
        <h3>Compétences</h3>
        <input
          className="profile__input"
          placeholder="React, Node.js, gestion de projet..."
          value={skillsText}
          onChange={(e) => setSkillsText(e.target.value)}
          onBlur={async () => {
            const skills = skillsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
            setProfile(await window.nexus.profile.setSkills(skills))
          }}
        />
        <p className="fieldspanel__meta">Séparez les compétences par des virgules.</p>
      </section>

      <section className="profile__section">
        <h3>CV</h3>
        {profile.cv ? (
          <>
            <p className="fieldspanel__meta">
              {profile.cv.fileName} — importé le{' '}
              {new Date(profile.cv.uploadedAt).toLocaleDateString('fr-FR')}
            </p>
            <textarea
              className="profile__input"
              rows={8}
              value={cvText}
              onChange={(e) => setCvText(e.target.value)}
              onBlur={async () => setProfile(await window.nexus.profile.setCvText(cvText))}
            />
            <button
              type="button"
              onClick={async () => {
                setProfile(await window.nexus.profile.clearCv())
                setCvText('')
              }}
            >
              Supprimer le CV
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={uploading}
            onClick={async () => {
              setUploading(true)
              setStatus(null)
              const { profile: updated, autoFillError } = await window.nexus.profile.uploadCv()
              setProfile(updated)
              setSkillsText(updated.skills.join(', '))
              setCvText(updated.cv?.rawText ?? '')
              setUploading(false)
              setStatus(
                autoFillError
                  ? `CV importé, mais le remplissage automatique a échoué : ${autoFillError}`
                  : 'CV importé et profil rempli automatiquement ✓'
              )
            }}
          >
            {uploading ? 'Import et analyse en cours…' : 'Importer un CV (PDF/DOCX)'}
          </button>
        )}
      </section>

      <section className="profile__section">
        <h3>Notes libres</h3>
        <textarea
          className="profile__input"
          rows={6}
          value={profile.freeTextNotes}
          onChange={(e) => setProfile({ ...profile, freeTextNotes: e.target.value })}
          onBlur={async () =>
            setProfile(await window.nexus.profile.setFreeTextNotes(profile.freeTextNotes))
          }
          placeholder="Préférences de poste, ce que vous voulez mettre en avant..."
        />
      </section>

      {status && <p className="settings__test-result">{status}</p>}
    </div>
  )
}
