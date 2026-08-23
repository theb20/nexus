import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { ExtractedCvProfile } from '@shared/types/profile'
import type { ToolSpec } from './tools'

// Shared between all three providers so the extraction shape (and the
// prompt asking for it) only needs to be defined once. The model isn't
// asked for stable ids for experience/education entries - withIds() below
// mints them locally instead.
export const cvProfileSchema = z.object({
  contact: z.object({
    fullName: z.string().default(''),
    email: z.string().default(''),
    phone: z.string().default(''),
    location: z.string().default('')
  }),
  experience: z
    .array(
      z.object({
        title: z.string().default(''),
        company: z.string().default(''),
        startDate: z.string().default(''),
        endDate: z.string().default(''),
        description: z.string().default('')
      })
    )
    .default([]),
  education: z
    .array(
      z.object({
        school: z.string().default(''),
        degree: z.string().default(''),
        year: z.string().default('')
      })
    )
    .default([]),
  skills: z.array(z.string()).default([])
})

export type ParsedCvProfile = z.infer<typeof cvProfileSchema>

export const CV_PROFILE_JSON_SCHEMA: ToolSpec['parameters'] = {
  type: 'object',
  properties: {
    contact: {
      type: 'object',
      properties: {
        fullName: { type: 'string' },
        email: { type: 'string' },
        phone: { type: 'string' },
        location: { type: 'string' }
      },
      required: ['fullName', 'email', 'phone', 'location']
    },
    experience: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          company: { type: 'string' },
          startDate: { type: 'string', description: 'ex: "2022" ou "Jan 2022"' },
          endDate: { type: 'string', description: 'chaîne vide si poste actuel' },
          description: { type: 'string' }
        },
        required: ['title', 'company', 'startDate', 'endDate', 'description']
      }
    },
    education: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          school: { type: 'string' },
          degree: { type: 'string' },
          year: { type: 'string' }
        },
        required: ['school', 'degree', 'year']
      }
    },
    skills: { type: 'array', items: { type: 'string' } }
  },
  required: ['contact', 'experience', 'education', 'skills']
}

export const CV_EXTRACTION_PROMPT = (
  cvText: string
): string => `Voici le texte extrait d'un CV. Extrait-en les informations structurées suivantes : coordonnées (nom complet, email, téléphone, ville), expériences professionnelles, formation, et compétences. Laisse un champ vide ("") si l'information n'est pas présente dans le texte - n'invente rien.

Texte du CV :
${cvText}`

export function withIds(parsed: ParsedCvProfile): ExtractedCvProfile {
  return {
    contact: parsed.contact,
    experience: parsed.experience.map((e) => ({ id: randomUUID(), ...e })),
    education: parsed.education.map((e) => ({ id: randomUUID(), ...e })),
    skills: parsed.skills
  }
}
