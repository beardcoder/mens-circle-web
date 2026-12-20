/** `/admin/login`: the password, then back to where the sign-in was asked for. */
import { button, control, cx } from '@lib/ui'
import { adminConfigured, safeTarget, signedIn } from '@server/auth'

import Field from '@components/shared/Field'
import FormStatus from '@components/site/forms/FormStatus'
import AdminLayout from '@layouts/AdminLayout'

import { page, redirect } from '../../http/route'

export default page((ctx) => {
  /** Where the sign-in was asked for; the sign-in answers with it once the password is right (`safeTarget`). */
  const target = safeTarget(ctx.url.searchParams.get('weiter'))

  if (signedIn(ctx.cookies)) return redirect(target)

  return (
    <AdminLayout title="Anmelden" bare>
      <div class="grid max-w-form gap-6 pt-8">
        <h1 class="text-sub text-fg">Anmelden</h1>
        {adminConfigured() ? (
          <form id="login" method="post" action={`/admin/login?weiter=${encodeURIComponent(target)}`} data-form="login" class="grid gap-5">
            <Field for="login-password" label="Passwort" errorId="login-password-error">
              <input
                id="login-password"
                name="password"
                type="password"
                required
                autofocus
                autocomplete="current-password"
                class={control('md')}
                aria-describedby="login-password-error"
              />
            </Field>
            <button type="submit" class={cx(button({ size: 'lg' }), 'sm:w-fit')}>
              Anmelden
            </button>
            <FormStatus form="login" />
          </form>
        ) : (
          <p class="text-md text-fg-soft">
            Die Verwaltung ist noch nicht eingerichtet: Auf dem Server fehlt <code>ADMIN_PASSWORD</code> (mindestens 12 Zeichen).
          </p>
        )}
      </div>
    </AdminLayout>
  )
})
