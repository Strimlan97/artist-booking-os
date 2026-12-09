import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

type Seed = {
  ids: { agencyA: string; artistA1: string }
  accounts: Array<{ key: string; email: string; password: string }>
}

function seed(): Seed {
  const here = dirname(fileURLToPath(import.meta.url))
  return JSON.parse(readFileSync(join(here, '../fixtures/seed-ids.json'), 'utf8'))
}

function account(s: Seed, key: string) {
  const a = s.accounts.find((x) => x.key === key)
  if (!a) throw new Error(key)
  return a
}

async function login(page: import('@playwright/test').Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('E-post').fill(email)
  await page.getByLabel('Lösenord').fill(password)
  await page.getByRole('button', { name: 'Logga in' }).click()
  await expect(page.getByRole('heading', { name: 'Arbetsytor' })).toBeVisible({ timeout: 15000 })
}

test.describe('M01 foundation demo flow', () => {
  test('owner invites, invitee accepts, portals see logistics only', async ({ browser }) => {
    const s = seed()
    const owner = account(s, 'ownerA')

    const ownerCtx = await browser.newContext()
    const ownerPage = await ownerCtx.newPage()
    await login(ownerPage, owner.email, owner.password)

    await ownerPage.getByRole('link', { name: 'Öppna' }).first().click()
    await expect(ownerPage.getByText('Beslutskö')).toBeVisible()

    await ownerPage.getByRole('link', { name: 'Artister' }).click()
    const unique = `Demo Band ${Date.now()}`
    await ownerPage.getByLabel('Artistnamn').fill(unique)
    await ownerPage.getByRole('button', { name: 'Skapa artist' }).click()
    await expect(ownerPage.getByText(`Artist skapad: ${unique}`)).toBeVisible()

    const inviteEmail = `invitee-${Date.now()}@northline.example`
    await ownerPage.getByLabel('Välj artist').selectOption({ label: unique })
    await ownerPage.getByLabel('Mottagarens e-post').fill(inviteEmail)
    await ownerPage.getByLabel('Roll').selectOption('management')
    await ownerPage.getByRole('button', { name: 'Skapa inbjudan' }).click()
    await expect(ownerPage.getByText('Inbjudan skapad')).toBeVisible()
    const token = (await ownerPage.locator('.token-box').innerText()).trim()
    expect(token.length).toBeGreaterThan(20)

    // Invitee signs up and accepts
    const inviteeCtx = await browser.newContext()
    const inviteePage = await inviteeCtx.newPage()
    await inviteePage.goto(`/login?email=${encodeURIComponent(inviteEmail)}`)
    await inviteePage.getByRole('button', { name: 'Skapa testkonto' }).click()
    await inviteePage.getByLabel('Visningsnamn').fill('Invitee Manager')
    await inviteePage.getByLabel('Lösenord').fill('InviteeTest123!')
    await inviteePage.getByRole('button', { name: 'Skapa konto' }).click()
    await expect(inviteePage.getByRole('heading', { name: 'Arbetsytor' })).toBeVisible({
      timeout: 15000,
    })

    await inviteePage.getByRole('link', { name: 'Acceptera inbjudan' }).click()
    await inviteePage.getByLabel('Inbjudningstoken').fill(token)
    await inviteePage.getByRole('button', { name: 'Acceptera' }).click()
    await expect(inviteePage.getByText('Managementportal')).toBeVisible({ timeout: 15000 })

    // Owner publishes gig sheet for seeded Aurora artist path
    await ownerPage.getByRole('link', { name: 'Spelningar' }).click()
    await expect(ownerPage.getByText('Byråvy')).toBeVisible()
    await expect(ownerPage.getByText('INTERNT: förhandla ej under 35k')).toBeVisible()
    await expect(ownerPage.getByText('40 000 SEK')).toBeVisible()

    await inviteeCtx.close()
    await ownerCtx.close()

    // Seeded manager sees published sheet, not fees
    const mgr = account(s, 'managerA1')
    const mgrCtx = await browser.newContext()
    const mgrPage = await mgrCtx.newPage()
    await login(mgrPage, mgr.email, mgr.password)
    await mgrPage.getByRole('link', { name: 'Öppna portal' }).first().click()
    await expect(mgrPage.getByText('Managementportal')).toBeVisible()
    await expect(mgrPage.locator('strong', { hasText: 'Malmö Hall Demo' })).toBeVisible()
    await expect(mgrPage.getByText('Intern not: blockerad')).toBeVisible()
    await expect(mgrPage.getByText('Gage: blockerad')).toBeVisible()
    await mgrCtx.close()
  })
})
