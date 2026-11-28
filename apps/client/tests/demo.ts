import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export async function signInDemo(page: Page, name: string) {
  await page.goto('/demo')
  await page.getByRole('button', { name, exact: true }).click()
  await expect(page.locator('#main-content')).toBeVisible()
}

export async function openWorkspaceMenu(page: Page) {
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  if (await menu.isVisible()) await menu.click()
}

export async function goToWorkspacePage(page: Page, name: string) {
  await openWorkspaceMenu(page)
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name, exact: true }).click()
}

export async function toggleWorkspaceTheme(page: Page) {
  await openWorkspaceMenu(page)
  await page.getByRole('button', { name: 'Toggle theme' }).click()
  const close = page.getByRole('button', { name: 'Close menu' })
  if (await close.isVisible()) await close.click()
}
