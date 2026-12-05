import { expect, test, type Page } from '@playwright/test';

import { backToDashboard, openChildSettings, saveChanges, signInAs } from './session';
import { adminFetch, resetChild, testEnv } from './test-env';

/**
 * The wake-by line (issue #64). The day is seeded into yesterday and the browser clock set on it (Baby
 * Buddy refuses entries in the future). The child is made 8 months old on that day, with no history:
 * the cycle is the age default and bedtime the child's "Day ends" (19:00).
 */
const yesterday = (hours: number, minutes = 0, dayOffset = 0) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1 + dayOffset, hours, minutes);
};
const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

let childSlug: string;
let seededBirthDate: string;

test.beforeEach(async () => {
  await resetChild();
  const children = (await adminFetch('children/')) as { results: { id: number; slug: string; birth_date: string }[] };
  const child = children.results.find((candidate) => candidate.id === testEnv.childId)!;
  childSlug = child.slug;
  seededBirthDate = child.birth_date;
  const day = yesterday(12);
  const born = new Date(day.getFullYear(), day.getMonth() - 8, day.getDate() - 5);
  await adminFetch(`children/${childSlug}/`, { method: 'PATCH', body: JSON.stringify({ birth_date: isoDate(born) }) });
});

test.afterEach(async () => {
  await adminFetch(`children/${childSlug}/`, { method: 'PATCH', body: JSON.stringify({ birth_date: seededBirthDate }) });
  await resetChild();
});

const post = (path: string, body: object) =>
  adminFetch(path, { method: 'POST', body: JSON.stringify({ child: testEnv.childId, ...body }) });

/** Woke at 06:40 after a night from 19:00, then napped 09:00–09:45. */
async function morning() {
  await post('sleep/', { start: yesterday(19, 0, -1).toISOString(), end: yesterday(6, 40).toISOString(), nap: false });
  await post('sleep/', { start: yesterday(9, 0).toISOString(), end: yesterday(9, 45).toISOString(), nap: true });
}

const napFrom = (hours: number, minutes = 0) => post('timers/', { name: 'molly:sleep', start: yesterday(hours, minutes).toISOString() });

/** Starts the browser clock just after `time`, as the clock runs on while the page loads. */
async function clockAt(page: Page, time: Date) {
  await page.clock.install({ time: new Date(time.getTime() + 1_000) });
}

const line = (page: Page) => page.getByTestId('wake-by');
const row = (page: Page) => page.getByTestId('window-row');
const wakeOn = (more: object = {}) => ({ children: { [testEnv.childId]: { suggestWake: true, ...more } } });

test('with Suggest wake time off (the default), a running nap shows no wake line', async ({ page }) => {
  // Given
  await morning();
  await napFrom(12, 30);
  await clockAt(page, yesterday(13));

  // When
  await signInAs(page, testEnv.parentB);

  // Then
  await expect(row(page)).toBeVisible();
  await expect(line(page)).toHaveCount(0);
});

test('with it on, no line while awake, and the line above the window row once a nap runs', async ({ page }) => {
  // Given
  await morning();
  await clockAt(page, yesterday(12, 35));
  await signInAs(page, testEnv.parentB, wakeOn());
  await expect(row(page)).toBeVisible();
  await expect(line(page)).toHaveCount(0);

  // When: the other parent starts a nap (Start sleep here would save Baby Buddy's real clock).
  await napFrom(12, 30);
  await page.reload();

  // Then
  await expect(line(page)).toHaveText(/^(Wake around \d\d:\d\d · keeps bedtime 19:00|Bedtime likely \d\d:\d\d( · \d+ min later)?)$/);
  const [wake, window] = await Promise.all([line(page).boundingBox(), row(page).boundingBox()]);
  expect(wake!.y).toBeLessThan(window!.y);
});

test('the night sleep shows no wake line', async ({ page }) => {
  // Given
  await morning();
  await post('sleep/', { start: yesterday(13, 0).toISOString(), end: yesterday(14, 0).toISOString(), nap: true });
  await post('sleep/', { start: yesterday(16, 0).toISOString(), end: yesterday(16, 45).toISOString(), nap: true });
  await napFrom(19, 30);
  await clockAt(page, yesterday(20, 30));

  // When
  await signInAs(page, testEnv.parentB, wakeOn());

  // Then
  await expect(page.getByLabel(/night sleep so far$/)).toBeVisible();
  await expect(line(page)).toHaveCount(0);
});

test('tapping the line shows where it comes from, and tapping again hides it, without writing anything', async ({ page }) => {
  // Given
  await morning();
  await napFrom(12, 30);
  await clockAt(page, yesterday(13));
  await signInAs(page, testEnv.parentB, wakeOn());
  await expect(line(page)).toBeVisible();
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') writes.push(`${request.method()} ${request.url()}`);
  });

  // When
  await line(page).click();

  // Then
  const detail = page.getByTestId('wake-by-detail');
  await expect(detail).toContainText(/Cycle about \d+ min, based on age \(8 months\) · usual bedtime 19:00/);
  await expect(detail).toContainText('Estimate · not medical advice');
  await line(page).click();
  await expect(detail).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("the child's Bedtime to keep moves the line's bedtime", async ({ page }) => {
  // Given
  await morning();
  await napFrom(12, 30);
  await clockAt(page, yesterday(13));
  await signInAs(page, testEnv.parentB);
  await openChildSettings(page, 'Test');

  // When
  await page.getByRole('switch', { name: 'Suggest wake time' }).filter({ visible: true }).click();
  await page.getByRole('radio', { name: 'Fixed time' }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'Bedtime to keep 15 minutes later' }).filter({ visible: true }).click();
  await saveChanges(page);
  await backToDashboard(page);
  await line(page).click();

  // Then
  await expect(page.getByTestId('wake-by-detail')).toContainText('bedtime set 19:15');
});
