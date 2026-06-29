import { checkFileHash, type VTFileResult } from '@/lib/api/virustotal'
import { lookupHash, type HashlookupResult } from '@/lib/api/hashlookup'
import type { ParsedEmail, ModuleResult, Signal, APIKeys } from '@/types'

const DANGEROUS_EXTENSIONS = ['.exe', '.bat', '.cmd', '.ps1', '.vbs', '.js', '.jar', '.msi', '.scr', '.hta', '.pif', '.com']
const SUSPICIOUS_EXTENSIONS = ['.doc', '.docm', '.xls', '.xlsm', '.xlsb', '.ppt', '.pptm', '.zip', '.rar', '.7z', '.iso', '.img']

export interface FileRaw {
  attachments: Array<{
    filename: string
    sha256?: string
    vtResult?: VTFileResult
    hashlookup?: HashlookupResult
    extensionType: 'dangerous' | 'suspicious' | 'safe'
  }>
}

export async function runFileModule(email: ParsedEmail, keys: APIKeys): Promise<ModuleResult> {
  try {
    const signals: Signal[] = []
    let score = 0
    const rawAttachments: FileRaw['attachments'] = []

    if (!email.attachments || email.attachments.length === 0) {
      signals.push({ label: 'No attachments', value: 'none', severity: 'info' })
      return { module: 'File Analysis', status: 'pass', score: 0, weight: 0.10, signals, raw: { attachments: [] } satisfies FileRaw }
    }

    signals.push({ label: 'Attachments found', value: email.attachments.length, severity: 'info' })

    for (const att of email.attachments) {
      const ext = '.' + (att.filename.split('.').pop()?.toLowerCase() ?? '')
      const isDangerous = DANGEROUS_EXTENSIONS.includes(ext)
      const isSuspicious = SUSPICIOUS_EXTENSIONS.includes(ext)
      const rawEntry: FileRaw['attachments'][number] = {
        filename: att.filename,
        sha256: att.sha256,
        extensionType: isDangerous ? 'dangerous' : isSuspicious ? 'suspicious' : 'safe',
      }

      if (isDangerous) {
        signals.push({ label: `Dangerous file: ${att.filename}`, value: ext, severity: 'critical' })
        score += 50
      } else if (isSuspicious) {
        signals.push({ label: `Suspicious file: ${att.filename}`, value: ext, severity: 'medium' })
        score += 15
      }

      if (att.sha256) {
        // Run CIRCL hashlookup (free, no key) and VT in parallel
        const [hashlookup, vtResult] = await Promise.all([
          lookupHash(att.sha256),
          keys.virustotal ? checkFileHash(att.sha256, keys.virustotal) : Promise.resolve(null),
        ])

        // CIRCL hashlookup result
        if (hashlookup) {
          rawEntry.hashlookup = hashlookup
          if (hashlookup.malicious) {
            signals.push({
              label: `CIRCL hashlookup: ${att.filename}`,
              value: `Known malicious — ${hashlookup.threat ?? 'malware'}`,
              severity: 'critical',
            })
            score += 60
          } else if (hashlookup.knownGood) {
            signals.push({
              label: `CIRCL hashlookup: ${att.filename}`,
              value: `Known good (NSRL: ${hashlookup.productName ?? hashlookup.fileName ?? 'software'})`,
              severity: 'info',
            })
          } else if (!hashlookup.found) {
            signals.push({ label: `CIRCL hashlookup: ${att.filename}`, value: 'not in database (unknown)', severity: 'low' })
          }
        }

        // VirusTotal result (more comprehensive, prioritize over hashlookup for scoring if available)
        if (vtResult) {
          rawEntry.vtResult = vtResult
          const total = vtResult.malicious + vtResult.suspicious + vtResult.harmless + vtResult.undetected
          if (vtResult.malicious > 0 || vtResult.suspicious > 0) {
            signals.push({
              label: `VT hash: ${att.filename}`,
              value: `${vtResult.malicious}/${total} engines malicious`,
              severity: vtResult.malicious > 0 ? 'critical' : 'high',
            })
            // Only add VT score if hashlookup didn't already penalize (avoid double-counting)
            if (!hashlookup?.malicious) {
              score += vtResult.malicious * 25 + vtResult.suspicious * 10
            }
          } else if (total > 0) {
            signals.push({ label: `VT clean: ${att.filename}`, value: `0/${total} engines`, severity: 'info' })
          }
        } else if (!keys.virustotal) {
          signals.push({ label: 'VirusTotal', value: 'skipped (no API key)', severity: 'info' })
        }
      }

      rawAttachments.push(rawEntry)
    }

    if (score === 0 && signals.length === 1) {
      signals.push({ label: 'File checks passed', value: 'no threats detected', severity: 'info' })
    }

    const clampedScore = Math.min(score, 100)
    const status = clampedScore === 0 ? 'pass' : clampedScore < 40 ? 'warn' : 'fail'

    return { module: 'File Analysis', status, score: clampedScore, weight: 0.10, signals, raw: { attachments: rawAttachments } satisfies FileRaw }
  } catch (e) {
    return { module: 'File Analysis', status: 'skipped', score: 0, weight: 0.10, signals: [{ label: 'Error', value: String(e), severity: 'info' }] }
  }
}
