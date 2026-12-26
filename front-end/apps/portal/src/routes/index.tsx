import { Button } from '@fyda/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@fyda/ui/components/card'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import {
  fetchPortalPrescriptions,
  fetchPortalProfile,
  fetchPortalTimeline,
  restorePortalSession,
  usePortalSession,
} from '../lib/portal-api'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function formatDate(value: string | null | undefined) {
  if (!value) return '—'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString()
}

function HomePage() {
  const session = usePortalSession()

  useEffect(() => {
    void restorePortalSession()
  }, [])

  if (!session) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col items-start gap-6 py-6">
        <h1 className="text-3xl font-semibold">Patient portal home</h1>
        <p className="text-muted-foreground">
          Sign in with your Fayda ID and the verification code sent to your
          phone to view your visits, prescriptions and care timeline.
        </p>
        <Button asChild>
          <Link to="/login">Sign in</Link>
        </Button>
      </div>
    )
  }

  return <SignedInHome />
}

function SignedInHome() {
  const profile = useQuery({
    queryKey: ['portal-profile'],
    queryFn: fetchPortalProfile,
  })
  const timeline = useQuery({
    queryKey: ['portal-timeline'],
    queryFn: fetchPortalTimeline,
  })
  const prescriptions = useQuery({
    queryKey: ['portal-prescriptions'],
    queryFn: fetchPortalPrescriptions,
  })

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">
            {profile.data?.fullName ?? 'My health'}
          </h1>
          <p className="text-muted-foreground">
            Your visits, prescriptions and care timeline across facilities.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Profile</CardTitle>
          <CardDescription>Registered identity details</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          {profile.isLoading ? (
            <p className="text-muted-foreground">Loading profile…</p>
          ) : profile.isError ? (
            <p role="alert" className="text-destructive">
              {profile.error instanceof Error
                ? profile.error.message
                : 'Could not load your profile.'}
            </p>
          ) : profile.data ? (
            <>
              <div>
                <span className="text-muted-foreground">Fayda ID: </span>
                {profile.data.faydaId}
              </div>
              <div>
                <span className="text-muted-foreground">Date of birth: </span>
                {profile.data.dateOfBirth}
              </div>
              <div>
                <span className="text-muted-foreground">Sex: </span>
                {profile.data.sex}
              </div>
              <div>
                <span className="text-muted-foreground">Phone: </span>
                {profile.data.phone}
              </div>
              <div>
                <span className="text-muted-foreground">Region: </span>
                {profile.data.region}
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Prescriptions</CardTitle>
          <CardDescription>
            Medicines prescribed to you across facilities
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          {prescriptions.isLoading ? (
            <p className="text-muted-foreground">Loading prescriptions…</p>
          ) : prescriptions.isError ? (
            <p role="alert" className="text-destructive">
              {prescriptions.error instanceof Error
                ? prescriptions.error.message
                : 'Could not load your prescriptions.'}
            </p>
          ) : (prescriptions.data ?? []).length === 0 ? (
            <p className="text-muted-foreground">No prescriptions yet.</p>
          ) : (
            (prescriptions.data ?? []).map((prescription) => (
              <div
                key={prescription.prescriptionId}
                className="rounded-lg border p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {prescription.doctorName ?? 'Doctor'} ·{' '}
                    {formatDate(prescription.issuedAtUtc)}
                  </p>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                    {prescription.status}
                  </span>
                </div>
                {prescription.notes ? (
                  <p className="mt-1 text-muted-foreground">
                    {prescription.notes}
                  </p>
                ) : null}
                <ul className="mt-3 flex flex-col gap-2">
                  {prescription.items.map((item) => (
                    <li
                      key={item.itemId}
                      className="flex flex-wrap justify-between gap-2 rounded-md bg-muted/40 px-3 py-2"
                    >
                      <span>
                        {item.drugName} {item.strength} ({item.form}) —{' '}
                        {item.dose}, {item.frequency}
                      </span>
                      <span className="text-muted-foreground">
                        {item.remainingQuantity} of {item.quantity} remaining
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Care timeline</CardTitle>
          <CardDescription>Your visits across facilities</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {timeline.isLoading ? (
            <p className="text-muted-foreground">Loading visits…</p>
          ) : timeline.isError ? (
            <p role="alert" className="text-destructive">
              {timeline.error instanceof Error
                ? timeline.error.message
                : 'Could not load your visits.'}
            </p>
          ) : (timeline.data ?? []).length === 0 ? (
            <p className="text-muted-foreground">No visits recorded yet.</p>
          ) : (
            (timeline.data ?? []).map((item) => (
              <div
                key={item.visitId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3"
              >
                <div>
                  <p className="font-medium">{item.reason}</p>
                  <p className="text-muted-foreground">
                    {formatDate(item.createdAt)}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                  {item.status}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
