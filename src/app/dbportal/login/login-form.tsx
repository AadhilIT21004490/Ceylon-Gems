'use client'

import { Field, Label } from '@/components/fieldset'
import { Input } from '@/components/input'
import { useActionState } from 'react'
import { signIn } from '../actions'

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, null)

  return (
    <form action={formAction} className="mt-6 grid gap-5">
      <Field>
        <Label>Email</Label>
        <Input type="email" name="email" autoComplete="email" required autoFocus />
      </Field>
      <Field>
        <Label>Password</Label>
        <Input type="password" name="password" autoComplete="current-password" required />
      </Field>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="mt-1 rounded-full bg-cyprus px-5 py-3 text-sm font-medium text-sand transition hover:bg-cyprus/90 disabled:opacity-60"
      >
        {pending ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  )
}
