import { expect } from '@playwright/test';
import { test } from './demo-fixture.ts';

const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test('CLB yêu cầu bổ sung hồ sơ có/không mở nộp minh chứng và gia sư nhận thông báo', async ({ browser, baseURL }) => {
  const staffContext = await browser.newContext({ baseURL });
  const tutorContext = await browser.newContext({ baseURL });
  try {
    const club = await staffContext.newPage();
    const tutor = await tutorContext.newPage();

    await club.goto('/');
    await club.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await club.getByLabel('Tên đăng nhập, email hoặc số điện thoại').fill('Admin');
    await club.getByLabel('Mật khẩu').fill('Admin@123');
    await club.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(club.getByRole('heading', { name: 'Tổng quan CLB', exact: true })).toBeVisible();

    await club.getByRole('button', { name: /Hồ sơ chờ duyệt/ }).click();
    await club.getByRole('button', { name: /Xem hồ sơ/ }).first().click();
    await club.getByText('Yêu cầu bổ sung hoặc từ chối').click();
    const toggle = club.getByRole('switch', { name: 'Cho phép gia sư nộp bổ sung minh chứng' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await club.getByLabel('Lý do').fill('Ảnh minh chứng chưa rõ thông tin sinh viên.');
    await club.getByLabel('Minh chứng cần bổ sung (tuỳ chọn)').fill('Ảnh thẻ sinh viên HCMUE mặt trước');
    await club.getByRole('button', { name: 'Lưu quyết định' }).click();
    await expect(club.getByText('Yêu cầu bổ sung', { exact: true }).first()).toBeVisible();

    await tutor.goto('/');
    await tutor.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await tutor.getByLabel('Tên đăng nhập, email hoặc số điện thoại').fill('linh@example.test');
    await tutor.getByLabel('Mật khẩu').fill('DemoGiaSu!2026');
    await tutor.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(tutor.getByText('CLB yêu cầu bổ sung hồ sơ và minh chứng')).toBeVisible();
    await expect(tutor.getByText(/Ảnh thẻ sinh viên HCMUE mặt trước/)).toBeVisible();

    await tutor.getByRole('button', { name: /Bổ sung ngay/ }).click();
    await expect(tutor.getByText('Minh chứng bổ sung theo yêu cầu của CLB')).toBeVisible();
    await tutor.locator('[name="studentId"]').fill('TEST-001');
    await tutor.locator('[name="issuedOn"]').fill('2025-01-01');
    await tutor.locator('[name="issuedBy"]').fill('Demo');
    for (const key of ['idFront', 'idBack', 'studentCard']) {
      await tutor.locator('input[name="' + key + '"]').setInputFiles({
        name: key + '.png', mimeType: 'image/png', buffer: tinyPng,
      });
    }
    await tutor.getByRole('button', { name: 'Gửi hồ sơ xét duyệt' }).click();
    await expect(tutor.getByRole('alert').last()).toContainText('CLB yêu cầu nộp bổ sung minh chứng');

    await tutor.locator('input[type="file"][name="file"]').setInputFiles({
      name: 'the-sinh-vien.png',
      mimeType: 'image/png',
      buffer: tinyPng,
    });
    await tutor.getByRole('button', { name: 'Gửi hồ sơ xét duyệt' }).click();
    await expect(tutor.getByText('Hồ sơ đang chờ Ban điều phối CLB kiểm tra và phê duyệt.')).toBeVisible();

    await club.getByRole('button', { name: /Quay lại/ }).click();
    await club.getByRole('button', { name: /Xem hồ sơ/ }).first().click();
    await expect(club.getByText('Tải ảnh minh chứng')).toBeVisible();
    await club.getByText('Yêu cầu bổ sung hoặc từ chối').click();
    await club.getByLabel('Lý do').fill('Ghi rõ thêm khối lớp từng giảng dạy.');
    await club.getByRole('button', { name: 'Lưu quyết định' }).click();

    await tutor.getByRole('navigation').getByRole('button', { name: 'Tổng quan' }).click();
    await tutor.getByRole('navigation').getByRole('button', { name: 'Hồ sơ gia sư' }).click();
    await expect(tutor.getByText(/CLB không yêu cầu nộp thêm minh chứng/)).toBeVisible();
    await expect(tutor.locator('input[type="file"]')).toHaveCount(0);
    await tutor.getByLabel('Kinh nghiệm').fill('Hai năm hỗ trợ học sinh THCS và lớp 10');
    await tutor.getByRole('button', { name: 'Gửi hồ sơ xét duyệt' }).click();
    await expect(tutor.getByText('Hồ sơ đang chờ Ban điều phối CLB kiểm tra và phê duyệt.')).toBeVisible();
    await expect(tutor.getByText('Tải ảnh minh chứng')).toBeVisible();
  } finally {
    await Promise.all([staffContext.close(), tutorContext.close()]);
  }
});
