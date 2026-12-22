import { expect } from '@playwright/test';
import { test } from './demo-fixture.ts';

test('Tìm và lưu lớp trên trình duyệt', async ({ page }) => {
  await page.goto('/');
  const filters = page.getByRole('form', { name: 'Lọc lớp' });
  const results = page.getByRole('region', { name: 'Kết quả tìm lớp' });
  await expect(results.getByRole('status')).toHaveText('6 lớp');
  await results.getByLabel('Sắp xếp lớp').selectOption('high');
  await expect(results.getByRole('heading', { level: 3 }).first()).toHaveText('Hóa học · Lớp 12');
  await filters.getByLabel('Môn học').selectOption({ label: 'Tiếng Anh' });
  await expect(filters.getByLabel('Môn học').locator('option[value="__other__"]')).toHaveCount(0);
  await expect(filters.getByLabel('Môn học').locator('option[value="Tiếng Hàn"]')).toHaveCount(0);
  await filters.getByLabel('Hình thức').selectOption('online');
  await filters.getByRole('button', { name: 'Lọc' }).click();
  await expect(results.getByRole('status')).toHaveText('1 lớp');
  const save = results.getByRole('button', { name: 'Lưu lớp GS-DEMO-07' });
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await results.getByRole('button', { name: 'Xem GS-DEMO-07' }).click();
  await page.getByRole('button', { name: 'Quay lại lớp đang tuyển' }).click();
  await expect(results.getByRole('status')).toHaveText('1 lớp');
  await results.getByRole('button', { name: 'Xóa lọc' }).click();
  await expect(filters.getByLabel('Môn học')).toHaveValue('');
  await expect(filters.getByLabel('Tìm môn khác')).toHaveCount(0);
  await expect(results.getByRole('status')).toHaveText('6 lớp');
  await page.reload();
  await page.getByRole('button', { name: 'Lớp đã lưu' }).click();
  await expect(results.getByRole('status')).toHaveText('1 lớp');
  await save.click();
  await expect(results.getByRole('status')).toHaveText('0 lớp');
});

test('Giao diện tìm lớp vừa màn hình và mở hướng dẫn bằng bàn phím', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Xem GS-DEMO-02' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: test.info().outputPath('catalog-' + width + '.png') });
  }
  const guide = page.getByRole('button', { name: 'Hướng dẫn nhận lớp' });
  await guide.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(guide).toBeFocused();
});
