import type { FileRef } from '@/types/db'
import { supabase, supabaseConfigured } from '@/data/supabase-backend'
import { uid } from './utils'

/* File attachments. Demo mode keeps blobs in IndexedDB (this browser only);
   Supabase mode uploads to the private "uploads" storage bucket. */

export const MAX_FILE_BYTES = 20 * 1024 * 1024
export const ALLOWED_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]
export const ACCEPT_ATTR = '.pdf,.png,.jpg,.jpeg,.webp,.txt,.zip,.doc,.docx,.xls,.xlsx,.pptx'

export function validateFile(f: File): string | null {
  if (f.size > MAX_FILE_BYTES) return `"${f.name}" 20 MB-аас их байна (${(f.size / 1048576).toFixed(1)} MB).`
  if (f.type && !ALLOWED_TYPES.includes(f.type)) return `"${f.name}" төрлийн файл зөвшөөрөгдөөгүй. PDF, зураг, Office, ZIP, TXT оруулна уу.`
  return null
}

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('ismd-files', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('files')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function uploadFile(f: File): Promise<FileRef> {
  const err = validateFile(f)
  if (err) throw new Error(err)
  const id = uid()
  const ref: FileRef = { id, name: f.name, size: f.size, type: f.type || 'application/octet-stream' }
  if (supabaseConfigured && supabase) {
    const { error } = await supabase.storage.from('uploads').upload(`${id}/${f.name}`, f, { upsert: false })
    if (error) throw error
    return ref
  }
  const db = await idb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite')
    tx.objectStore('files').put(f, id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  return ref
}

export async function openFile(ref: FileRef) {
  if (supabaseConfigured && supabase) {
    const { data, error } = await supabase.storage.from('uploads').createSignedUrl(`${ref.id}/${ref.name}`, 60)
    if (error) throw error
    window.open(data.signedUrl, '_blank', 'noopener')
    return
  }
  const db = await idb()
  const blob: Blob | undefined = await new Promise((resolve, reject) => {
    const req = db.transaction('files').objectStore('files').get(ref.id)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  if (!blob) throw new Error('Файл энэ хөтөч дээр олдсонгүй (demo горимд файлууд зөвхөн оруулсан хөтөч дээр хадгалагдана).')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = ref.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export const fmtSize = (n: number) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB')
