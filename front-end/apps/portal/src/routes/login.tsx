import { Button } from '@fyda/ui/components/button'
import {
  CardContent,
  CardFooter,
  CardHeader,
} from '@fyda/ui/components/card'
import { Input } from '@fyda/ui/components/input'
import {
  LoginBrand,
  LoginHeading,
  LoginShell,
  loginCodeInputClassName,
  loginErrorClassName,
  loginInputClassName,
  loginNoticeClassName,
  loginPrimaryButtonClassName,
  loginSecondaryButtonClassName,
} from '@fyda/ui/components/login-shell'
import { cn } from '@fyda/ui/lib/utils'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { startPatientLogin, verifyPatientCode } from '../lib/portal-api'

export const Route = createFileRoute('/login')({
  component: LoginPage,
})

type Step = 'fayda' | 'code'

function LoginPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('fayda')
  const [faydaId, setFaydaId] = useState('')
  const [code, setCode] = useState('')
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [busy, setBusy] = useState<Step | null>(null)
  const [error, setError] = useState<string | null>(null)

  function resetFlow() {
    setStep('fayda')
    setChallengeId(null)
    setCode('')
    setError(null)
  }

  async function handleFayda(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const normalized = faydaId.replace(/\s+/g, '').trim()
    if (!/^\d{12,19}$/.test(normalized)) {
      setError('Enter your 12 to 19 digit Fayda ID.')
      return
    }

    setBusy('fayda')
    try {
      const challenge = await startPatientLogin(normalized)
      setChallengeId(challenge.challengeId)
      setCode('')
      setStep('code')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-in failed.')
    } finally {
      setBusy(null)
    }
  }

  async function handleCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!challengeId) {
      resetFlow()
      return
    }
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit verification code.')
      return
    }

    setBusy('code')
    try {
      await verifyPatientCode(challengeId, code)
      await navigate({ to: '/', replace: true })
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Verification failed.',
      )
    } finally {
      setBusy(null)
    }
  }

  const busyNow = busy !== null

  return (
    <LoginShell footerText="Protected patient portal">
      <CardHeader className="space-y-4 p-6 sm:p-8 sm:pb-6">
        <LoginBrand />
        <LoginHeading title="Login" />
      </CardHeader>

      <CardContent className="px-6 pb-6 sm:px-8">
        {step === 'fayda' ? (
          <form
            id="portal-login-form"
            className="space-y-4"
            onSubmit={handleFayda}
          >
            <div className="space-y-1.5">
              <label
                htmlFor="faydaId"
                className="text-sm font-medium text-[#0F2740]"
              >
                Fayda ID
              </label>
              <Input
                id="faydaId"
                name="faydaId"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="3078213602903794"
                value={faydaId}
                onChange={(event) => setFaydaId(event.target.value)}
                className={loginInputClassName}
              />
            </div>
            {error ? (
              <p role="alert" className={loginErrorClassName}>
                {error}
              </p>
            ) : null}
          </form>
        ) : (
          <form id="portal-login-form" className="space-y-4" onSubmit={handleCode}>
            <p className={loginNoticeClassName}>
              We sent a 6-digit verification code to the phone number linked to
              your Fayda ID.
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="code"
                className="text-sm font-medium text-[#0F2740]"
              >
                Verification code
              </label>
              <Input
                id="code"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                className={loginCodeInputClassName}
              />
            </div>
            {error ? (
              <p role="alert" className={loginErrorClassName}>
                {error}
              </p>
            ) : null}
          </form>
        )}
      </CardContent>

      <CardFooter className="flex items-center gap-3 px-6 pt-0 pb-6 sm:px-8 sm:pb-8">
        {step === 'fayda' ? (
          <Button
            variant="outline"
            size="lg"
            className={cn(loginSecondaryButtonClassName, 'flex-1')}
            asChild
          >
            <Link to="/">
              <ArrowLeft aria-hidden="true" />
              Back to home
            </Link>
          </Button>
        ) : (
          <Button
            variant="outline"
            size="lg"
            className={cn(loginSecondaryButtonClassName, 'flex-1')}
            type="button"
            onClick={resetFlow}
            disabled={busyNow}
          >
            <ArrowLeft aria-hidden="true" />
            Back
          </Button>
        )}
        <Button
          type="submit"
          form="portal-login-form"
          size="lg"
          className={cn(loginPrimaryButtonClassName, 'flex-1')}
          disabled={busyNow}
        >
          {busyNow ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Please wait
            </>
          ) : step === 'fayda' ? (
            'Continue'
          ) : (
            'Sign in'
          )}
        </Button>
      </CardFooter>
    </LoginShell>
  )
}
