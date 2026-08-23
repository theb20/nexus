export interface ExtractedField {
  id: string
  tag: string
  type: string
  label: string
  name?: string
  value: string
  checked?: boolean
  required: boolean
}

export interface ClickableElement {
  id: string
  tag: string
  text: string
}

export interface ExtractedPage {
  url: string
  title: string
  fields: ExtractedField[]
  clickables: ClickableElement[]
  bodyTextExcerpt: string
}

export interface FieldSuggestion {
  fieldId: string
  value?: string
  checked?: boolean
}

export interface FieldApplyResult {
  fieldId: string
  ok: boolean
}

export interface ElementStatus {
  exists: boolean
  visible: boolean
  enabled: boolean
  inViewport: boolean
}
