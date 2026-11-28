import { expect, test } from '@playwright/test'
import { signInAs } from './session'

test('a browser join link requires sign-in, review and a separate confirmation', async ({ page, browser }, info) => {
  await signInAs(page, 'Maya Chen')
  await page.getByRole('link', { name: 'New project' }).click()
  const title = 'Campus QR Workshop'
  await page.getByRole('textbox', { name: 'Project name' }).fill(title)
  await page.getByRole('textbox', { name: 'Description' }).fill('Run a workshop for students using QR invites.')
  await page.getByRole('textbox', { name: 'Role name' }).fill('Contributor')
  await page.getByRole('button', { name: 'Create project' }).click()
  const codes = page.getByRole('region', { name: 'Team QR codes' })
  await codes.getByRole('button', { name: 'Create join QR' }).click()
  await expect(codes.locator('svg title')).toHaveText('Formation team join QR code')
  const link = await codes.getByRole('textbox', { name: 'Join link' }).inputValue()
  expect(new URL(link).hash).toMatch(/^#code=[A-Za-z0-9_-]{43}$/)

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: info.project.use.baseURL })
  try {
    const student = await context.newPage()
    await student.goto(link)
    await expect(student).toHaveURL(info.project.use.baseURL + '/signin')
    await expect(student.getByRole('heading', { name: 'Sign in' })).toBeVisible()
    await expect(student.getByRole('region', { name: 'Join review' })).toHaveCount(0)
    await signInAs(student, 'Alex Morgan')
    await student.goto(link)
    const review = student.getByRole('region', { name: 'Join review' })
    await expect(review.getByRole('heading', { name: title })).toBeVisible()
    await expect(page.getByText('1 of 4 members')).toBeVisible()
    await expect.poll(() => student.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await review.getByRole('button', { name: 'Confirm and join' }).click()
    await expect(review.getByText('You joined the team.')).toBeVisible()
    await review.getByRole('link', { name: 'Open team workspace' }).click()
    await expect(student.getByText('2 of 4 members')).toBeVisible()
    await page.reload()
    await expect(page.getByText('2 of 4 members')).toBeVisible()
    await page.getByRole('region', { name: 'Team QR codes' }).getByText('Issued codes').click()
    await expect(page.getByRole('region', { name: 'Team QR codes' }).getByText(/^used/)).toBeVisible()
  } finally {
    await context.close()
  }
})

test('saved project data and local drafts stay available offline and clear on sign-out', async ({ page, context }) => {
  await signInAs(page, 'Maya Chen')
  await page.getByRole('link', { name: /Campus Carbon Map/ }).click()
  await expect(page.getByRole('heading', { name: 'Campus Carbon Map' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => (
    localStorage.getItem('formation.offline.demo:maya') ?? ''
  ).includes('Campus Carbon Map'))).toBe(true)
  await context.setOffline(true)
  await expect(page.getByText(/Offline · viewing saved data/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Campus Carbon Map' })).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'My Projects' }).click()
  await page.getByRole('link', { name: 'New project' }).click()
  await page.getByRole('textbox', { name: 'Project name' }).fill('Offline Garden Draft')
  await expect(page.getByRole('button', { name: 'Create project' })).toBeDisabled()
  await page.getByRole('button', { name: 'Save local draft' }).click()
  await expect(page.getByText('Draft saved on this device.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Project name' }).clear()
  await page.getByRole('button', { name: 'Restore local draft' }).click()
  await expect(page.getByRole('textbox', { name: 'Project name' })).toHaveValue('Offline Garden Draft')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect.poll(() => page.evaluate(() => [
    localStorage.getItem('formation.offline.demo:maya'),
    localStorage.getItem('formation.draft.demo:maya'),
  ])).toEqual([null, null])
  await context.setOffline(false)
})
