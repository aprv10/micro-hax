import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function signIn(page: Page, name: string) {
  await page.goto('/')
  await page.getByRole('button', { name, exact: true }).click()
  await expect(page.getByRole('navigation')).toBeVisible()
}

test('a project owner approves invitations, replaces a declined candidate and sees the member join', async ({ page, browser }, info) => {
  test.setTimeout(75_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, 'Maya Chen')
  await page.getByRole('link', { name: 'New project' }).click()
  const project = 'Campus Climate Lab'
  await page.getByRole('textbox', { name: 'Project name' }).fill(project)
  await page.getByRole('textbox', { name: 'Description' }).fill('Build a map of campus climate projects.')
  await page.getByRole('spinbutton', { name: 'Maximum team size' }).fill('2')
  await page.getByRole('textbox', { name: 'Role name' }).fill('Frontend developer')
  await page.getByRole('button', { name: 'Add skill requirement' }).click()
  await page.getByRole('textbox', { name: 'Skill', exact: true }).fill('React')
  await page.getByRole('button', { name: 'Create project' }).click()

  const composer = page.getByRole('region', { name: 'Team matching' })
  await composer.getByRole('button', { name: 'Suggest a team' }).click()
  await expect(composer.getByText('Alex Morgan', { exact: true })).toBeVisible()
  await expect(composer.getByText('React · Expert')).toBeVisible()
  await expect(composer.getByRole('group', { name: 'Compare team suggestions' })
    .getByRole('button', { name: /Eli Park for Frontend developer/ })).toBeVisible()
  await composer.getByRole('button', { name: 'Draft invitations' }).click()
  const message = 'Alex, can you lead the accessible map interface?'
  await composer.getByRole('textbox', { name: 'Message for Alex Morgan' }).fill(message)
  await composer.getByRole('button', { name: 'Review invitations' }).click()
  const review = composer.getByRole('region', { name: 'Invitation review' })
  await expect(review.getByText(message)).toBeVisible()
  await review.screenshot({ path: info.outputPath('invitation-review.png'), animations: 'disabled' })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.setViewportSize({ width: 1440, height: 900 })

  const recipient = await browser.newContext({
    viewport: { width: 390, height: 844 }, colorScheme: 'light', baseURL: info.project.use.baseURL,
  })
  try {
    const inbox = await recipient.newPage()
    await signIn(inbox, 'Alex Morgan')
    await inbox.getByRole('link', { name: 'Inbox' }).click()
    await expect(inbox.getByRole('heading', { name: 'No invitations yet' })).toBeVisible()
    await review.getByRole('button', { name: 'Approve and send' }).click()
    await expect(composer.getByText('1 invitation sent.')).toBeVisible()
    await inbox.bringToFront()
    await expect(inbox.getByText(message)).toBeVisible({ timeout: 16_000 })
    await expect.poll(() => inbox.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await inbox.screenshot({ path: info.outputPath('mobile-inbox.png'), animations: 'disabled' })
    await inbox.getByRole('button', { name: 'Toggle theme' }).click()
    await expect(inbox.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(inbox.getByText(message)).toBeVisible()
    await inbox.getByRole('button', { name: 'Decline' }).click()
    await expect(inbox.getByText('declined', { exact: true })).toBeVisible()

    await page.bringToFront()
    const history = page.getByRole('region', { name: 'Sent invitations' })
    await history.getByText('History (1)', { exact: true }).click({ timeout: 16_000 })
    await expect(history.getByText('declined', { exact: true })).toBeVisible({ timeout: 16_000 })
    await composer.getByRole('button', { name: 'Suggest a team' }).click()
    await expect(composer.getByText('Eli Park', { exact: true })).toBeVisible()
    await composer.getByRole('button', { name: 'Draft invitations' }).click()
    await composer.getByRole('button', { name: 'Review invitations' }).click()
    await composer.getByRole('button', { name: 'Approve and send' }).click()
    await expect(composer.getByText('1 invitation sent.')).toBeVisible()
    await inbox.getByRole('button', { name: 'Sign out' }).click()
    await signIn(inbox, 'Eli Park')
    await inbox.getByRole('link', { name: 'Inbox' }).click()
    await expect(inbox.getByRole('heading', { name: project })).toBeVisible()
    await inbox.getByRole('button', { name: 'Accept and join' }).click()
    await inbox.getByRole('link', { name: 'Open team workspace' }).click()
    await expect(inbox.getByText('2 of 2 members')).toBeVisible()
    await expect(inbox.getByText('ready', { exact: true })).toBeVisible()
    await page.bringToFront()
    await expect(page.getByText('2 of 2 members')).toBeVisible({ timeout: 16_000 })
  } finally {
    await recipient.close()
  }
})
