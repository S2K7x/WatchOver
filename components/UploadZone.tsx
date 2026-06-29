'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getAllKeys } from '@/lib/storage'

export default function UploadZone() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleFile = useCallback(async (file: File) => {
    setError(null)
    setLoading(true)

    const allowed = ['.eml', '.msg', '.txt']
    const ext = '.' + file.name.split('.').pop()?.toLowerCase()
    if (!allowed.includes(ext) && file.type !== 'text/plain') {
      setError('Unsupported file type. Please upload a .eml, .msg, or .txt file.')
      setLoading(false)
      return
    }

    // Retrieve keys from localStorage and pass them server-side
    const keys = getAllKeys()

    const formData = new FormData()
    formData.append('file', file)
    formData.append('keys', JSON.stringify(keys))

    // Store file + keys in sessionStorage for the analyze page to use
    sessionStorage.setItem('wov_pending_file_name', file.name)
    sessionStorage.setItem('wov_pending_keys', JSON.stringify(keys))

    // Convert file to base64 to pass via sessionStorage
    const arrayBuffer = await file.arrayBuffer()
    const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)))
    sessionStorage.setItem('wov_pending_file_b64', base64)
    sessionStorage.setItem('wov_pending_file_type', file.type)

    setLoading(false)
    router.push('/analyze')
  }, [router])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        onDrop={onDrop}
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onClick={() => inputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all duration-200
          ${dragging
            ? 'border-cyan-400 bg-cyan-950/30 shadow-[0_0_24px_rgba(34,211,238,0.15)]'
            : 'border-zinc-700 bg-zinc-900/50 hover:border-zinc-500 hover:bg-zinc-800/50'
          }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".eml,.msg,.txt"
          className="hidden"
          onChange={onFileChange}
        />

        <div className="flex flex-col items-center gap-4">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center transition-colors
            ${dragging ? 'bg-cyan-500/20' : 'bg-zinc-800'}`}>
            <svg className={`w-8 h-8 ${dragging ? 'text-cyan-400' : 'text-zinc-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-cyan-400">
              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              <span className="text-sm">Loading email...</span>
            </div>
          ) : (
            <>
              <div>
                <p className="text-zinc-200 font-medium text-lg">Drop your email here</p>
                <p className="text-zinc-500 text-sm mt-1">or click to browse</p>
              </div>
              <p className="text-zinc-600 text-xs">.eml · .msg · .txt</p>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 p-3 rounded-lg bg-red-950/50 border border-red-800 text-red-400 text-sm">
          {error}
        </div>
      )}
    </div>
  )
}
