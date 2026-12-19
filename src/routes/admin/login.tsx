/** `/admin/login`: the password, then back to where the sign-in was asked for. */
import { formAction } from '@lib/form-action'
import { cx } from '@lib/jsx'
import { button, control } from '@lib/ui'
import { adminConfigured, safeTarget, signedIn } from '@server/auth'

import Field from '@components/shared/Field'
import AdminLayout from '@layouts/AdminLayout'

import { page, redirect } from '../../http/route'

export default page({
  actions: ['session.signIn'],

  load(ctx) {
    /** Where the sign-in was asked for; the action goes there once the password is right (`safeTarget`). */
    const target = safeTarget(ctx.url.searchParams.get('weiter'))

    if (signedIn(ctx.cookies)) return redirect(target)

    return {
      configured: adminConfigured(),
      /** `weiter` stays in the address, so a wrong password keeps it for the next try. */
      signInPath: formAction('session.signIn', `&weiter=${encodeURIComponent(target)}`),
      error: ctx.form?.action === 'session.signIn' && !ctx.form.ok ? ctx.form.error : '',
    }
  },

  view: ({ configured, signInPath, error }) => (
    <AdminLayout title="Anmelden" bare>
      <div class="grid max-w-form gap-6 pt-8">
        <h1 class="text-sub text-fg">Anmelden</h1>
        {configured ? (
          <form method="post" action={signInPath} class="grid gap-5">
            <Field for="login-password" label="Passwort" errorId="login-password-error" error={error}>
              <input
                id="login-password"
                name="password"
                type="password"
                required
                autofocus
                autocomplete="current-password"
                class={control('md')}
                aria-invalid={error ? 'true' : undefined}
                aria-describedby="login-password-error"
              />
            </Field>
            <button type="submit" class={cx(button({ size: 'lg' }), 'sm:w-fit')}>
              Anmelden
            </button>
          </form>
        ) : (
          <p class="text-md text-fg-soft">
            Die Verwaltung ist noch nicht eingerichtet: Auf dem Server fehlt <code>ADMIN_PASSWORD</code> (mindestens 12 Zeichen).
          </p>
        )}
      </div>
    </AdminLayout>
  ),
})
