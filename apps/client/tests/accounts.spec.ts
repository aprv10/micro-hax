import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { signInAs } from './session'

const user = { id: 'test-student', email: 'student@example.edu', aud: 'authenticated' }
const session = { access_token: 'test-access-token', refresh_token: 'test-refresh-token', expires_in: 3600, token_type: 'bearer', user }
const authorization = '**/__test_supabase/auth/v1/authorize?**'
const tokenExchange = '**/__test_supabase/auth/v1/token?grant_type=pkce'

async function mockNewProfile(page: Page, name: string) {
  await page.route('**/api/projects?mine=*', route => route.fulfill({ json: [] }))
  await page.route('**/api/profile', async route => {
    expect(route.request().headers().authorization).toBe('Bearer ' + session.access_token)
    await route.fulfill({ json: {
      id: user.id, name, bio: '', interests: '', preferences: '', discoverable: false,
      skills: [], portfolio: [], slots: [], onboarded: false,
    } })
  })
}

test('the landing page explains the product and leads to dedicated sign-up and sign-in routes', async ({ page }, info) => {
  const base = info.project.use.baseURL
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto('/onboarding/about')
  await expect(page).toHaveURL(base + '/')
  await expect(page.getByRole('heading', { name: 'Find your team.' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Set up profile' })).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#landing-main')).toBeFocused()
  await page.locator('#landing-main').blur()
  for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 640]]) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect(page.getByRole('link', { name: 'Create an account' }).first()).toBeInViewport()
    await page.screenshot({ path: info.outputPath('landing-' + width + '.png'), animations: 'disabled' })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Toggle theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.screenshot({ path: info.outputPath('landing-dark-390.png'), animations: 'disabled' })
  await page.getByRole('link', { name: 'Create an account' }).first().click()
  await expect(page).toHaveURL(base + '/signup')
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await page.getByRole('link', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(base + '/signin')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await page.getByRole('link', { name: 'Formation home' }).click()
  await expect(page).toHaveURL(base + '/')
})

test('signed-out visitors cannot open workspace pages and signed-in students skip the public pages', async ({ page }, info) => {
  const base = info.project.use.baseURL
  await page.goto('/projects')
  await expect(page).toHaveURL(base + '/')
  await expect(page.getByRole('heading', { name: 'Find your team.' })).toBeVisible()
  await signInAs(page, 'Maya Chen')
  await page.goto('/signin')
  await expect(page).toHaveURL(base + '/')
  await page.goto('/signup')
  await expect(page).toHaveURL(base + '/')
  await expect(page.locator('#main-content')).toBeVisible()
})

test('email sign-up waits for confirmation before offering profile setup', async ({ page }, info) => {
  let signups = 0
  await page.route('**/__test_supabase/auth/v1/signup?**', async route => {
    signups++
    const callback = new URL(route.request().url()).searchParams.get('redirect_to')
    expect(callback).toBe(info.project.use.baseURL + '/auth/callback')
    const input = route.request().postDataJSON()
    expect(input.email).toBe(user.email)
    expect(input.code_challenge).toBeTruthy()
    if (signups === 1) {
      await route.fulfill({ status: 422, json: { code: 'weak_password', msg: 'Choose a stronger password.' } })
    } else {
      await route.fulfill({ json: user })
    }
  })
  await page.route(tokenExchange, async route => {
    expect(route.request().postDataJSON().auth_code).toBe('confirmed-email')
    await route.fulfill({ json: session })
  })
  await mockNewProfile(page, 'New member')
  await page.goto('/signup')
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  const password = page.getByLabel('Password', { exact: true })
  await password.fill('short')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  expect(signups).toBe(0)
  await password.fill('test-password')
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(password).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Hide password' }).click()
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Choose a stronger password.')
  await password.fill('stronger-test-password')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText(user.email)
  await expect(page.getByRole('link', { name: 'Set up profile' })).toHaveCount(0)
  await page.goto('/auth/callback?code=confirmed-email')
  await expect(page.getByRole('heading', { name: 'What are you building?' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Set up profile' }).click()
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('')
})

test('an email sign-up rate limit shows a plain message', async ({ page }) => {
  await page.route('**/__test_supabase/auth/v1/signup?**', route => route.fulfill({
    status: 429, json: { code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' },
  }))
  await page.goto('/signup')
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill('test-password')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Too many sign-up emails were sent. Wait a while or sign in instead.')
})

test('Google sign-in recovers from cancellation and keeps the team link through profile setup', async ({ page }, info) => {
  const base = info.project.use.baseURL
  const join = '/join#code=' + 'j'.repeat(43)
  let attempts = 0
  await page.route(authorization, async route => {
    attempts++
    const params = new URL(route.request().url()).searchParams
    expect(params.get('provider')).toBe('google')
    expect(params.get('redirect_to')).toBe(base + '/auth/callback')
    expect(params.get('code_challenge')).toBeTruthy()
    await route.fulfill({ status: 302, headers: {
      location: base + '/auth/callback' + (attempts === 1 ? '?error=access_denied' : '?code=google-code'),
    } })
  })
  await page.route(tokenExchange, async route => {
    expect(route.request().postDataJSON().auth_code).toBe('google-code')
    await route.fulfill({ json: session })
  })
  await page.route('**/api/profile', async route => {
    const stored = route.request().method() === 'PUT'
    await route.fulfill({ json: {
      id: user.id, name: 'Riya Singh', bio: '', interests: '', preferences: '', discoverable: false,
      skills: [], portfolio: [], slots: [], onboarded: stored,
    } })
  })
  await page.route('**/api/join/preview', route => route.fulfill({ status: 404, json: { detail: 'Join code unavailable.' } }))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(join)
  await expect(page).toHaveURL(base + '/signin')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.screenshot({ path: info.outputPath('mobile-signin-dark.png'), animations: 'disabled' })
  await page.getByRole('button', { name: 'Sign in with Google' }).click()
  await expect(page.getByRole('alert')).toContainText('Sign-in was cancelled')
  await page.getByRole('button', { name: 'Sign in with Google' }).click()
  await expect(page).toHaveURL(base + join)
  await expect(page.getByLabel('Join link or code')).toHaveValue('j'.repeat(43))
  await page.getByRole('link', { name: 'Set up profile' }).click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Riya Singh')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Finish setup' }).click()
  await expect(page).toHaveURL(base + join)
  await expect(page.getByLabel('Join link or code')).toHaveValue('j'.repeat(43))
})

test('a returning student can sign in by email from the confirmation page', async ({ page }) => {
  await page.route('**/__test_supabase/auth/v1/token?grant_type=password', async route => {
    expect(route.request().postDataJSON().email).toBe(user.email)
    await route.fulfill({ json: session })
  })
  await mockNewProfile(page, 'Returning Student')
  await page.goto('/auth/callback?code=used-in-another-browser')
  await expect(page.getByRole('status')).toContainText('If you confirmed your email')
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill('test-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.locator('.desktop-sidebar .account-summary')).toContainText('Returning Student')
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Set up profile' }).click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Returning Student')
})
