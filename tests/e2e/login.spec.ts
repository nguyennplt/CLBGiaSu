import { expect } from '@playwright/test';
import { test } from './demo-fixture.ts';

for (const [username, password, heading] of [
  ['Admin', 'Admin@123', 'Tổng quan CLB'],
  ['GS1', 'GS1@123', 'Xin chào, GS1'],
]) {
  test('Đăng nhập đúng vai trò của ' + username, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.getByLabel('Tên đăng nhập, email hoặc số điện thoại').fill(username);
    await page.getByLabel('Mật khẩu').fill(password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  });
}
