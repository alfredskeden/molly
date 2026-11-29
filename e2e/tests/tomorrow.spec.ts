import { expect, test, type Page } from '@playwright/test';

import { signInAs } from './session';
import { adminFetch, resetChild, testEnv } from './test-env';

/**
 * The sneak peek at tomorrow (issue #54, plans/implan-tomorrow-peek). Made-up days: an 8-month-old who
 * wakes at 06:45, naps 09:15–10:30 and 13:30–14:45 and goes to bed at 19:00, for the 14 days before the
 * night on screen. That night's bedtime is a sleep timer from 19:05; the browser clock is set on it.
 */
const day = (offset: number, hours: number, minutes = 0) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hours, minutes);
};
/** The evening of the live night: two days ago, so tomorrow is yesterday. */
const TONIGHT = -2;
const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

let childSlug: string;
let seededBirthDate: string;

async function bornMonthsAgo(months: number, extraDays = 0) {
  const at = day(TONIGHT, 12);
  const born = new Date(at.getFullYear(), at.getMonth() - months, at.getDate() - extraDays);
  await adminFetch(`children/${childSlug}/`, { method: 'PATCH', body: JSON.stringify({ birth_date: isoDate(born) }) });
}

test.beforeEach(async () => {
  await resetChild();
  const children = (await adminFetch('children/')) as { results: { id: number; slug: string; birth_date: string }[] };
  const child = children.results.find((candidate) => candidate.id === testEnv.childId)!;
  childSlug = child.slug;
  seededBirthDate = child.birth_date;
  await bornMonthsAgo(8);
});

test.afterEach(async () => {
  await adminFetch(`children/${childSlug}/`, { method: 'PATCH', body: JSON.stringify({ birth_date: seededBirthDate }) });
  await resetChild();
});

const post = (path: string, body: object) => adminFetch(path, { method: 'POST', body: JSON.stringify({ child: testEnv.childId, ...body }) });
const logSleep = (start: Date, end: Date, nap: boolean) => post('sleep/', { start: start.toISOString(), end: end.toISOString(), nap });

/** `days` usual days up to and including the live night's day, each from the night before it. */
async function usualDays(days: number) {
  for (let back = days - 1; back >= 0; back--) {
    const on = TONIGHT - back;
    await logSleep(day(on - 1, 19), day(on, 6, 45), false);
    await logSleep(day(on, 9, 15), day(on, 10, 30), true);
    await logSleep(day(on, 13, 30), day(on, 14, 45), true);
  }
}

const bedtimeTimer = () => post('timers/', { name: 'molly:sleep', user: testEnv.parentB.id, start: day(TONIGHT, 19, 5).toISOString() });

async function openAt(page: Page, time: Date, settings: Record<string, unknown> = {}) {
  await page.clock.install({ time: new Date(time.getTime() + 1_000) });
  await signInAs(page, testEnv.parentB, settings);
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const tomorrowPill = (page: Page) => button(page, "See tomorrow's likely naps and bedtime");
const wakeLine = (page: Page) => page.getByTestId('forecast-wake');
const ghost = (page: Page, name: string) => button(page, new RegExp(`^${name} likely \\d\\d:\\d\\d to \\d\\d:\\d\\d$`));

async function stepLater(page: Page, taps: number) {
  for (let tap = 0; tap < taps; tap++) await button(page, 'Wake 15 minutes later').click();
}

test.describe('only during the night', () => {
  test('the Tomorrow button is on the live night', async ({ page }) => {
    // Given
    await usualDays(14);
    await bedtimeTimer();

    // When
    await openAt(page, day(TONIGHT, 22));

    // Then
    await expect(tomorrowPill(page)).toBeVisible();
    await expect(tomorrowPill(page)).toHaveText(/Tomorrow/);
  });

  test('not before the night starts', async ({ page }) => {
    // Given
    await usualDays(14);

    // When
    await openAt(page, day(TONIGHT, 18, 30));

    // Then
    await expect(page.getByTestId('window-row')).toBeVisible();
    await expect(tomorrowPill(page)).toHaveCount(0);
  });

  test('not on a past ring', async ({ page }) => {
    // Given
    await usualDays(14);
    await bedtimeTimer();
    await openAt(page, day(TONIGHT, 22));
    await expect(tomorrowPill(page)).toBeVisible();

    // When
    await button(page, 'Switch to today').click();

    // Then
    await expect(button(page, 'Back to now')).toBeVisible();
    await expect(tomorrowPill(page)).toHaveCount(0);
  });

  test('not for a 4-week-old', async ({ page }) => {
    // Given
    await bornMonthsAgo(0, 28);
    await usualDays(14);
    await bedtimeTimer();

    // When
    await openAt(page, day(TONIGHT, 22));

    // Then
    await expect(button(page, /^Stop sleep, /)).toBeVisible();
    await expect(tomorrowPill(page)).toHaveCount(0);
  });

  test('after midnight it is still Tomorrow, dated by its day', async ({ page }) => {
    // Given
    await usualDays(14);
    await bedtimeTimer();
    await openAt(page, day(TONIGHT + 1, 2));

    // When
    await tomorrowPill(page).click();

    // Then
    await expect(page.getByRole('heading', { name: 'Tomorrow' })).toBeVisible();
    const forecastDay = day(TONIGHT + 1, 12).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
    await expect(page.getByText(forecastDay, { exact: true })).toBeVisible();
  });
});

test.describe('the forecast', () => {
  test("shows tomorrow's naps and bedtime from the usual wake, and sends nothing", async ({ page }) => {
    // Given
    await usualDays(14);
    await bedtimeTimer();
    await openAt(page, day(TONIGHT, 22));
    const writes: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/') && request.method() !== 'GET') writes.push(`${request.method()} ${request.url()}`);
    });

    // When
    await tomorrowPill(page).click();

    // Then
    await expect(page.getByRole('heading', { name: 'Tomorrow' })).toBeVisible();
    await expect(ghost(page, 'Nap 1')).toBeVisible();
    await expect(ghost(page, 'Nap 2')).toBeVisible();
    await expect(ghost(page, 'Bedtime')).toBeVisible();
    await expect(wakeLine(page)).toHaveText('Assuming wake at 06:45 (usual)');
    await expect(page.getByText('Estimate · not medical advice').filter({ visible: true })).toBeVisible();
    await expect(button(page, /^Start sleep|^Stop sleep/)).toHaveCount(0);
    expect(writes).toEqual([]);
  });

  test('starts from Day starts until the wake is learned', async ({ page }) => {
    // Given
    await usualDays(2);
    await bedtimeTimer();
    await openAt(page, day(TONIGHT, 22));

    // When
    await tomorrowPill(page).click();

    // Then
    await expect(wakeLine(page)).toHaveText('Assuming wake at 07:00 (Day starts)');
  });

  test("today's skip doesn't carry over", async ({ page }) => {
    // Given
    await usualDays(14);
    await post('notes/', { note: 'Skipped nap 13:10–13:50', time: day(TONIGHT, 12, 30).toISOString(), tags: ['molly-skip'] });
    await bedtimeTimer();
    await openAt(page, day(TONIGHT, 22));

    // When
    await tomorrowPill(page).click();

    // Then
    await expect(ghost(page, 'Nap 2')).toBeVisible();
  });
});

test.describe('up in the early morning', () => {
  test('the button says Today and the forecast starts from the real wake', async ({ page }) => {
    // Given
    await usualDays(14);
    await logSleep(day(TONIGHT, 19, 5), day(TONIGHT + 1, 6, 5), false);
    await openAt(page, day(TONIGHT + 1, 6, 30));
    const todayPill = button(page, "See today's likely naps and bedtime");
    await expect(todayPill).toBeVisible();

    // When
    await todayPill.click();

    // Then
    await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
    await expect(wakeLine(page)).toHaveText('Assuming wake at 06:05 (awake)');
  });

  test('the morning takes over the forecast', async ({ page }) => {
    // Given
    await usualDays(14);
    await logSleep(day(TONIGHT, 19, 5), day(TONIGHT + 1, 6, 5), false);
    await openAt(page, day(TONIGHT + 1, 6, 30));
    await button(page, "See today's likely naps and bedtime").click();
    await expect(wakeLine(page)).toBeVisible();

    // When
    await page.clock.fastForward('25:00');

    // Then
    await expect(page.getByTestId('window-row')).toBeVisible();
    await expect(wakeLine(page)).toHaveCount(0);
  });
});

test.describe('adjusting the wake', () => {
  test('a later wake moves the day, a much later one drops a nap, and far off says so', async ({ page }) => {
    // Given
    await usualDays(14);
    await bedtimeTimer();
    await openAt(page, day(TONIGHT, 22));
    await tomorrowPill(page).click();
    const nap1At0645 = await ghost(page, 'Nap 1').getAttribute('aria-label');

    // When
    await stepLater(page, 3);

    // Then
    await expect(wakeLine(page)).toHaveText('Assuming wake at 07:30');
    await expect(ghost(page, 'Nap 1')).not.toHaveAttribute('aria-label', nap1At0645!);
    await expect(page.getByText(/likely off/)).toHaveCount(0);

    // When
    await stepLater(page, 13);

    // Then
    await expect(wakeLine(page)).toHaveText('Assuming wake at 10:45');
    await expect(page.getByText(/likely off/).filter({ visible: true })).toBeVisible();

    // When
    await stepLater(page, 5);

    // Then
    await expect(wakeLine(page)).toHaveText('Assuming wake at 12:00');
    await expect(ghost(page, 'Nap 1')).toBeVisible();
    await expect(ghost(page, 'Nap 2')).toHaveCount(0);
    await expect(ghost(page, 'Bedtime')).toBeVisible();
  });

  test("the adjustment isn't kept", async ({ page }) => {
    // Given
    await usualDays(14);
    await bedtimeTimer();
    await openAt(page, day(TONIGHT, 22));
    await tomorrowPill(page).click();
    await stepLater(page, 3);

    // When
    await button(page, 'Back to tonight').first().click();
    await tomorrowPill(page).click();

    // Then
    await expect(wakeLine(page)).toHaveText('Assuming wake at 06:45 (usual)');
  });
});

test.describe('details and leaving', () => {
  test("a forecast nap's detail is read-only and shows today's", async ({ page }) => {
    // Given
    await usualDays(14);
    await bedtimeTimer();
    await openAt(page, day(TONIGHT, 22));
    await tomorrowPill(page).click();

    // When
    await ghost(page, 'Nap 2').click();

    // Then
    const nap2 = page.getByLabel('Nap 2 likely', { exact: true });
    await expect(nap2).toBeVisible();
    await expect(nap2).toContainText('Today13:30 · 1h 15m');
    await expect(nap2).toContainText('Usually');
    await expect(nap2).not.toContainText('shift as you log');
    await expect(button(page, /^Remind me/)).toHaveCount(0);
    await expect(button(page, 'Start sleep')).toHaveCount(0);
    await expect(button(page, /^Skip /)).toHaveCount(0);
    await expect(button(page, 'Why this window?')).toHaveCount(0);
  });

  test('‹ Tonight returns to the live night', async ({ page }) => {
    // Given
    await usualDays(14);
    await bedtimeTimer();
    await openAt(page, day(TONIGHT, 22));
    await tomorrowPill(page).click();

    // When
    await page.getByRole('button', { name: 'Back to tonight' }).first().click();

    // Then
    await expect(wakeLine(page)).toHaveCount(0);
    await expect(tomorrowPill(page)).toBeVisible();
    await expect(button(page, /^Stop sleep, /)).toBeVisible();
  });
});
