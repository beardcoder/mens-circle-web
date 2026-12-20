import { beforeEach, expect, test } from 'bun:test'

import { config } from '../src/server/config'
import { openDatabase, useDatabase } from '../src/server/db/client'
import { adminConfigured, passwordMatches, signedIn, signIn, signOut } from '../src/server/auth'

/** The request's cookies, as Bun hands them to a route. */
const jar = () => new Bun.CookieMap()

beforeEach(() => {
  useDatabase(openDatabase(':memory:'))
  config.ADMIN_PASSWORD = 'a-long-test-password'
})

test('without a password of 12 characters nobody signs in', async () => {
  config.ADMIN_PASSWORD = ''
  expect(adminConfigured()).toBe(false)
  expect(await passwordMatches('')).toBe(false)
  config.ADMIN_PASSWORD = 'short'
  expect(await passwordMatches('short')).toBe(false)
})

test('the password is accepted as plain text or as a hash', async () => {
  expect(await passwordMatches('a-long-test-password')).toBe(true)
  expect(await passwordMatches('a-long-test-passwore')).toBe(false)

  config.ADMIN_PASSWORD = await Bun.password.hash('hashed-test-password', { algorithm: 'bcrypt', cost: 4 })
  expect(await passwordMatches('hashed-test-password')).toBe(true)
  expect(await passwordMatches('a-long-test-password')).toBe(false)
})

test('a session lives in its cookie until sign-out; a foreign token is nothing', () => {
  const cookies = jar()

  expect(signedIn(cookies)).toBe(false)
  signIn(cookies, true)
  expect(signedIn(cookies)).toBe(true)

  const forged = jar()

  forged.set('mk_session', 'not-a-session')
  expect(signedIn(forged)).toBe(false)

  signOut(cookies)
  expect(signedIn(cookies)).toBe(false)
})
