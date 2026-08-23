import { extname } from 'node:path'
import { parsePdf } from './parsePdf'
import { parseDocx } from './parseDocx'

export async function parseCv(filePath: string): Promise<string> {
  const ext = extname(filePath).toLowerCase()
  if (ext === '.pdf') return parsePdf(filePath)
  if (ext === '.docx') return parseDocx(filePath)
  throw new Error(`Format de fichier non supporté : ${ext} (utilisez .pdf ou .docx)`)
}
