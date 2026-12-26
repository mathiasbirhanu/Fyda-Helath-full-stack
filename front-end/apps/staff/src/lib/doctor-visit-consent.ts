import {
  clearConsentApproval,
  readConsentApproval,
  type StoredConsentApproval,
} from './consent-flow'

const APPROVAL_PREFIX = 'fyda.consent.approval.'

function normalizeName(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

function matches(
  approval: StoredConsentApproval,
  facilityId: string,
  patientName: string,
) {
  return (
    approval.facilityId === facilityId &&
    normalizeName(approval.patientName) === normalizeName(patientName)
  )
}

function listStoredApprovals(): StoredConsentApproval[] {
  if (typeof sessionStorage === 'undefined') return []

  const approvals: StoredConsentApproval[] = []
  for (let index = 0; index < sessionStorage.length; index += 1) {
    const key = sessionStorage.key(index)
    if (!key?.startsWith(APPROVAL_PREFIX)) continue
    const requestId = key.slice(APPROVAL_PREFIX.length)
    const approval = readConsentApproval(requestId)
    if (approval) approvals.push(approval)
  }
  return approvals
}

export function findVerifiedConsentApproval({
  facilityId,
  patientName,
  now = Date.now(),
}: {
  facilityId: string | null | undefined
  patientName: string | null | undefined
  now?: number
}): StoredConsentApproval | null {
  if (!facilityId || !patientName) return null

  const active = listStoredApprovals()
    .filter((approval) => matches(approval, facilityId, patientName))
    .filter(
      (approval) =>
        approval.scope === 'FullHistory' || approval.scope === 'Encounter',
    )
    .filter((approval) => {
      const expiresAt = Date.parse(approval.expiresAt)
      return Number.isFinite(expiresAt) && expiresAt > now
    })
    .sort(
      (left, right) =>
        Date.parse(left.expiresAt) - Date.parse(right.expiresAt),
    )

  return active[0] ?? null
}

export function clearMatchingConsentApprovals({
  facilityId,
  patientName,
}: {
  facilityId: string | null | undefined
  patientName: string | null | undefined
}) {
  if (!facilityId || !patientName) return

  for (const approval of listStoredApprovals()) {
    if (matches(approval, facilityId, patientName)) {
      clearConsentApproval(approval.requestId)
    }
  }
}
