import { expect, test, type Browser, type Page } from '@playwright/test';

const pickup = 'Toshkent, Pilot pickup 10';
const destination = 'Samarqand, Pilot destination 14';

async function signIn(browser: Browser, phone: string, width: number, path: string): Promise<Page> {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width, height: 900 } });
  await context.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
  const page = await context.newPage();
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Phone Number' }).fill(phone);
  await page.getByRole('button', { name: 'Send Code' }).click();
  await expect(page).toHaveURL(/\/verify-otp$/);
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  return page;
}

test('passenger and driver complete a pilot ride and admin reviews SOS', async ({ browser }) => {
  const passenger = await signIn(browser, '901234567', 360, '/home');
  const driver = await signIn(browser, '912345678', 420, '/driver');
  const admin = await signIn(browser, '933333333', 1280, '/admin/dashboard');

  try {
    await passenger.route('**/api/geocoding/search?*', (route) => {
      const start = new URL(route.request().url()).searchParams.get('q') === pickup;
      return route.fulfill({ json: { data: { places: [{
        address: start ? pickup : destination,
        coords: start ? { lat: 41.31, lng: 69.24 } : { lat: 39.65, lng: 66.96 },
      }] } } });
    });
    const pickupInput = passenger.getByRole('textbox', { name: 'Pickup address' });
    await pickupInput.fill(pickup);
    await pickupInput.press('Enter');
    const destinationInput = passenger.getByRole('textbox', { name: 'Destination address' });
    await expect(destinationInput).toBeEnabled();
    await destinationInput.fill(destination);
    await destinationInput.press('Enter');
    const requestRide = passenger.getByRole('button', { name: 'Request Ride' });
    await expect(requestRide).toBeEnabled();
    expect((await requestRide.boundingBox())?.height).toBeGreaterThanOrEqual(48);
    expect(await passenger.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

    await driver.context().setOffline(true);
    await expect(driver.getByText(/Internet aloqasi uzildi/)).toBeVisible();
    await requestRide.click();
    await expect(passenger).toHaveURL(/\/offers\/[a-f0-9]{24}$/);
    const rideId = passenger.url().split('/').at(-1);
    await driver.context().setOffline(false);

    await expect(driver.getByRole('link', { name: 'Send offer' })).toBeVisible();
    await expect(driver.getByText('Toshkent', { exact: true })).toBeVisible();
    await expect(driver.getByText(pickup)).toHaveCount(0);
    expect(await driver.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(420);
    await driver.getByRole('link', { name: 'Send offer' }).click();
    await expect(driver.getByText(pickup)).toHaveCount(0);
    await driver.getByRole('button', { name: 'Send Offer', exact: true }).click();
    await expect(driver).toHaveURL(/\/driver$/);

    const accept = passenger.getByRole('button', { name: 'Accept', exact: true });
    await expect(accept).toBeVisible();
    await expect(passenger.locator('a[href^="tel:"]')).toHaveCount(0);
    await accept.click();
    await expect(driver.getByText(pickup, { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(passenger.getByRole('link', { name: 'Call driver' })).toBeVisible();

    await driver.getByRole('button', { name: 'Chat', exact: true }).click();
    await passenger.getByRole('button', { name: 'Chat', exact: true }).first().click();
    const message = 'Pilot pickup confirmed';
    const messageInput = passenger.getByRole('textbox', { name: 'Type a message...' });
    await messageInput.fill(message);
    await passenger.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(driver.getByText(message, { exact: true })).toBeVisible();
    await expect(passenger.getByRole('img', { name: 'Read', exact: true })).toHaveCount(1);

    await driver.context().setOffline(true);
    await expect(driver.getByText('Connecting to chat…', { exact: true })).toBeVisible();
    const driverDraft = driver.getByRole('textbox', { name: 'Type a message...' });
    await driverDraft.fill('Driver is connected again');
    await expect(driver.getByRole('button', { name: 'Send', exact: true })).toBeDisabled();
    const missedMessage = 'Pickup point unchanged';
    await messageInput.fill(missedMessage);
    await passenger.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(passenger.getByText(missedMessage, { exact: true })).toBeVisible();
    await driver.context().setOffline(false);

    await expect(driver.getByText('Connected to chat', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(driver.getByText(missedMessage, { exact: true })).toHaveCount(1);
    await expect(passenger.getByRole('img', { name: 'Read', exact: true })).toHaveCount(2);
    await expect(driverDraft).toHaveValue('Driver is connected again');
    await driver.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(passenger.getByText('Driver is connected again', { exact: true })).toBeVisible();
    await Promise.all([passenger, driver].map((page) => page.getByRole('button', { name: 'Cancel', exact: true }).click()));

    const driverNotices = await driver.context().newPage();
    await driverNotices.setViewportSize({ width: 360, height: 900 });
    await driverNotices.goto('/driver/notifications');
    await driverNotices.getByRole('button', { name: /^Unread/ }).click();
    const chatNotices = driverNotices.getByRole('link', { name: 'Yangi xabar', exact: true });
    await expect(chatNotices).toHaveCount(2);
    expect(await driverNotices.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await expect(chatNotices.first()).toHaveAttribute('href', `/driver?chat=${rideId}`);
    const bell = driver.getByRole('button', { name: 'Notifications', exact: true });
    await bell.click();
    await driver.getByRole('button', { name: 'Mark all as read', exact: true }).click();
    await expect(driverNotices.getByText('You’re all caught up.', { exact: true })).toBeVisible();
    await driverNotices.reload();
    await expect(chatNotices).toHaveCount(2);
    await expect(driverNotices.getByRole('button', { name: 'Mark all as read', exact: true })).toHaveCount(0);
    await driverNotices.close();
    await driver.keyboard.press('Escape');
    await expect(bell).toHaveAttribute('aria-expanded', 'false');

    await passenger.getByRole('button', { name: 'SOS', exact: true }).click();
    await passenger.getByRole('button', { name: 'Request help from an admin' }).click();
    await expect(passenger.getByText('Help request sent')).toBeVisible();
    await admin.getByRole('button', { name: 'Mark as reviewed' }).click({ timeout: 15_000 });
    await expect(admin.getByText('Request reviewed')).toBeVisible();
    await passenger.bringToFront();
    await expect(passenger.getByText('Request reviewed')).toBeVisible({ timeout: 15_000 });

    await driver.getByRole('button', { name: 'Start ride' }).click();
    await driver.getByRole('button', { name: 'Complete ride' }).click();
    await expect(driver).toHaveURL(/\/driver\/history$/);
    await driver.getByRole('button', { name: 'Confirm cash received' }).click();
    await expect(driver.getByText('Cash received', { exact: true })).toBeVisible();
    await passenger.goto('/history');
    await expect(passenger.getByText('Cash received', { exact: true })).toBeVisible();
    await passenger.getByRole('button', { name: 'Rate ride' }).click();
    await passenger.getByRole('button', { name: '5 / 5' }).click();
    await passenger.getByRole('button', { name: 'Baholashni yuborish' }).click();
    await expect(passenger.getByText('Rated', { exact: true })).toBeVisible();

    const metrics = admin.getByRole('region', { name: 'Pilot metrics', exact: true });
    await metrics.getByRole('button', { name: 'Refresh pilot metrics' }).click();
    await expect(metrics.getByRole('row')).toHaveCount(5);
    const latest = metrics.getByRole('row').nth(1).getByRole('cell');
    await expect(latest.first()).toHaveText('1');
    await expect(latest.nth(1)).toHaveText('0 (0%)');
    await expect(latest.last()).toHaveText('1');
    await admin.setViewportSize({ width: 390, height: 900 });
    const scrollArea = metrics.getByRole('group', { name: 'Pilot metrics', exact: true });
    await expect(scrollArea).toBeVisible();
    expect(await scrollArea.evaluate((element) => (
      element.scrollWidth > element.clientWidth && element.getBoundingClientRect().right <= window.innerWidth
    ))).toBe(true);

    await driver.goto(`/driver?ride=${rideId}`);
    await expect(driver.getByText('This ride is no longer active')).toBeVisible();
    await expect(driver.getByRole('button', { name: 'Start ride' })).toHaveCount(0);
  } finally {
    await Promise.allSettled([passenger, driver, admin].map((page) => page.context().close()));
  }
});
