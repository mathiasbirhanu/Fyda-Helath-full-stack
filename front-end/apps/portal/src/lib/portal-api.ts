import { useSyncExternalStore } from 'react'

export interface PortalSession {
  accessToken: string
  refreshToken?: string
  tokenType: string
  expiresAt: string
  role: string
  fullName?: string
  phoneNumber?: string
}

export interface PortalProfile {
  patientId: string
  faydaId: string
  fullName: string
  dateOfBirth: string
  sex: string
  phone: string
  region: string
}

export interface PortalTimelineItem {
  visitId: string
  facilityId: string
  doctorId: string
  reason: string
  status: string
  createdAt: string
  routedAt: string | null
  sealedAt: string | null
}

export interface PortalPrescriptionItem {
  itemId: string
  drugName: string
  strength: string
  form: string
  dose: string
  frequency: string
  durationDays: number
  quantity: number
  dispensedQuantity: number
  remainingQuantity: number
  instructions: string | null
}

export interface PortalPrescription {
  prescriptionId: string
  visitId: string
  status: string
  issuedAtUtc: string
  expiresAtUtc: string
  doctorName: string | null
  facilityId: string | null
  notes: string | null
  items: PortalPrescriptionItem[]
}

const REFRESH_STORAGE_KEY = 'fyda.portal.refresh'

let session: PortalSession | null = null
let restorePromise: Promise<PortalSession | null> | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function usePortalSession() {
  return useSyncExternalStore(
    subscribe,
    () => session,
    () => null,
  )
}

export function getPortalSession() {
  return session
}

export function savePortalSession(next: PortalSession) {
  session = next
  if (next.refreshToken) {
    sessionStorage.setItem(REFRESH_STORAGE_KEY, next.refreshToken)
  }
  emit()
}

export function clearPortalSession() {
  session = null
  sessionStorage.removeItem(REFRESH_STORAGE_KEY)
  emit()
}

async function problemText(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as {
    title?: string
    detail?: string
    message?: string
  } | null
  return (
    payload?.detail ??
    payload?.message ??
    payload?.title ??
    `The request failed with status ${response.status}.`
  )
}

export async function startPatientLogin(faydaId: string) {
  const response = await fetch('/api/v1/auth/patient/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ faydaId: faydaId.trim() }),
  })
  if (!response.ok) throw new Error(await problemText(response))

  const payload = (await response.json().catch(() => null)) as {
    challengeId?: string
    expiresAt?: string
  } | null
  if (!payload?.challengeId) {
    throw new Error('No patient account was found for that Fayda ID.')
  }
  return payload as { challengeId: string; expiresAt: string }
}

export async function verifyPatientCode(challengeId: string, code: string) {
  const response = await fetch('/api/v1/auth/patient/login/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, code }),
  })
  if (!response.ok) throw new Error(await problemText(response))

  const next = (await response.json()) as PortalSession
  savePortalSession(next)
  return next
}

export async function refreshPortalSession(): Promise<PortalSession> {
  const refreshToken = sessionStorage.getItem(REFRESH_STORAGE_KEY)
  if (!refreshToken) {
    throw new Error('This session cannot be refreshed. Sign in again.')
  }

  const response = await fetch('/api/v1/auth/patient/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  if (!response.ok) {
    if (response.status === 401) clearPortalSession()
    throw new Error('The session expired. Sign in again.')
  }

  const next = (await response.json()) as PortalSession
  savePortalSession(next)
  return next
}

export async function restorePortalSession(): Promise<PortalSession | null> {
  if (session) return session
  if (restorePromise) return restorePromise
  if (!sessionStorage.getItem(REFRESH_STORAGE_KEY)) return null

  restorePromise = refreshPortalSession()
    .catch(() => null)
    .finally(() => {
      restorePromise = null
    })

  return restorePromise
}

async function authorizedFetch(
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<Response> {
  const current = session
  if (!current) throw new Error('Sign in to continue.')

  const headers = new Headers(init.headers)
  headers.set(
    'Authorization',
    `${current.tokenType || 'Bearer'} ${current.accessToken}`,
  )
  const response = await fetch(path, { ...init, headers })

  if (response.status === 401 && retry) {
    try {
      await refreshPortalSession()
      return authorizedFetch(path, init, false)
    } catch {
      throw new Error('Your session expired. Sign in again.')
    }
  }

  if (!response.ok) throw new Error(await problemText(response))
  return response
}

export async function fetchPortalProfile(): Promise<PortalProfile> {
  return (await authorizedFetch('/api/v1/portal/profile')).json()
}

export async function fetchPortalTimeline(): Promise<PortalTimelineItem[]> {
  return (await authorizedFetch('/api/v1/portal/timeline')).json()
}

export async function fetchPortalPrescriptions(): Promise<
  PortalPrescription[]
> {
  return (await authorizedFetch('/api/v1/portal/prescriptions')).json()
}
