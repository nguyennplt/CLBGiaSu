import { expect, type Page } from '@playwright/test';
import { test } from './demo-fixture.ts';

const orderCode = 'GS-DEMO-01';
const transferReference = 'E2E-DOI-SOAT-01';

async function submitLogin(page: Page, email: string) {
  await page.getByLabel('Email hoặc số điện thoại').fill(email);
  await page.getByLabel('Mật khẩu').fill('DemoGiaSu!2026');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
}

async function signIn(page: Page, email: string, homeHeading: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await submitLogin(page, email);
  await expect(page.getByRole('heading', { name: homeHeading, exact: true })).toBeVisible();
}

async function openAssignment(page: Page, navigationLabel: string) {
  await page.getByRole('navigation').getByRole('button', { name: navigationLabel }).click();
  await page.getByRole('button', { name: 'Mở lần giao' }).click();
}

test('CLB và gia sư giao lớp, đối soát và thu hồi quyền liên hệ khi hủy', async ({ browser, baseURL, demo }) => {
  const staffContext = await browser.newContext({ baseURL });
  const tutorContext = await browser.newContext({ baseURL });
  try {
    const club = await staffContext.newPage();
    const tutor = await tutorContext.newPage();
    await Promise.all([
      signIn(club, 'clb@example.test', 'Tổng quan CLB'),
      tutor.goto('/'),
    ]);

    await test.step('Khách xem lớp, đăng nhập và quay lại lớp đã chọn để ứng tuyển', async () => {
      await tutor.setViewportSize({ width: 390, height: 844 });
      await expect(tutor.getByRole('button', { name: 'Xem GS-DEMO-02' })).toBeVisible();
      const filters = tutor.getByRole('form', { name: 'Lọc lớp' });
      await filters.getByLabel('Môn học').selectOption('Toán');
      await filters.getByRole('button', { name: 'Lọc', exact: true }).click();
      const results = tutor.getByRole('region', { name: 'Kết quả tìm lớp' });
      await expect(results.getByRole('status')).toHaveText('1 lớp');
      await expect(results.getByRole('heading', { name: 'Toán · Lớp 8' })).toBeVisible();
      await expect(results.getByText('0900000001', { exact: true })).toHaveCount(0);
      expect(await tutor.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      await tutor.getByRole('button', { name: `Xem ${orderCode}` }).click();
      await expect(tutor.getByRole('heading', { name: 'Thông tin lớp' })).toBeVisible();
      await expect(tutor.getByText('0900000001', { exact: true })).toHaveCount(0);
      await tutor.getByRole('button', { name: 'Đăng nhập để ứng tuyển' }).click();
      await submitLogin(tutor, 'an@example.test');
      await expect(tutor.getByRole('heading', { name: 'Toán · Lớp 8' })).toBeVisible();
      expect(await demo.database.applications.countDocuments()).toBe(0);
      await tutor.getByRole('button', { name: 'Ứng tuyển nhận lớp' }).click();
      await expect(tutor.getByText('Đã gửi ứng tuyển.', { exact: true })).toBeVisible();
    });

    await test.step('CLB dùng tab và bộ lọc ứng viên, rồi xác nhận giao lớp', async () => {
      await club.getByRole('button', { name: `Xem ${orderCode}` }).click();
      const tabs = club.getByRole('tablist', { name: 'Chi tiết đơn lớp' });
      const overviewTab = tabs.getByRole('tab', { name: 'Tổng quan' });
      await expect(overviewTab).toHaveAttribute('aria-selected', 'true');
      await expect(club.getByRole('button', { name: 'Xem ứng viên' })).toHaveCount(0);
      await tabs.getByRole('tab', { name: 'Ứng viên' }).click();
      await expect(tabs.getByRole('tab', { name: 'Ứng viên' })).toHaveAttribute('aria-selected', 'true');
      await overviewTab.click();
      await overviewTab.focus();
      await club.keyboard.press('ArrowRight');
      await expect(tabs.getByRole('tab', { name: 'Ứng viên' })).toHaveAttribute('aria-selected', 'true');

      const candidates = club.getByRole('tabpanel', { name: 'Ứng viên' });
      await candidates.getByLabel('Trạng thái ứng tuyển').selectOption('accepted');
      await expect(candidates.getByText('Không có ứng viên theo bộ lọc.')).toBeVisible();
      await candidates.getByLabel('Trạng thái ứng tuyển').selectOption('pending');
      await expect(candidates.getByText('Minh An', { exact: false }).first()).toBeVisible();
      await candidates.getByRole('button', { name: 'Chấp thuận' }).click();
      await candidates.getByLabel('Trạng thái ứng tuyển').selectOption('accepted');
      const assignButton = candidates.getByRole('button', { name: 'Xác nhận giao lớp' });
      await assignButton.click();
      await expect(club.getByRole('dialog', { name: 'Xác nhận giao lớp' })).toBeVisible();
      await club.keyboard.press('Escape');
      await expect(club.getByRole('dialog')).toHaveCount(0);
      await expect(assignButton).toBeFocused();
      await assignButton.click();
      const dialog = club.getByRole('dialog', { name: 'Xác nhận giao lớp' });
      await dialog.getByLabel('Tỷ lệ phí nhận lớp (%)').fill('20');
      await dialog.getByLabel('Gia sư đã đồng ý nhận lớp').check();
      await dialog.getByRole('button', { name: 'Giao lớp và chốt phí' }).click();
      await expect(club.getByRole('heading', { name: 'Phí nhận lớp' })).toBeVisible();
    });

    await test.step('Gia sư khai báo chuyển khoản và chờ CLB đối soát', async () => {
      await openAssignment(tutor, 'Lớp được giao');
      await expect(tutor.getByText('Liên hệ sẽ mở sau khi CLB đối soát và xác nhận đã nhận đủ phí.')).toBeVisible();
      await expect(tutor.getByRole('button', { name: 'Xem liên hệ phụ huynh' })).toHaveCount(0);
      await tutor.getByLabel('Mã tham chiếu').fill(transferReference);
      await tutor.getByLabel('Ngày chuyển').fill('2026-12-11');
      await tutor.getByLabel('Mô tả minh chứng').fill('Chuyển khoản giả lập cho bài kiểm thử');
      await tutor.getByRole('button', { name: 'Gửi khai báo' }).click();
      await expect(tutor.getByText('Chờ xác nhận', { exact: true }).first()).toBeVisible();
      expect(await demo.database.tutoringRequests.findOne({ code: orderCode })).toMatchObject({ status: 'awaiting_payment' });
      expect(await demo.database.assignments.findOne({ requestCode: orderCode, active: true })).toMatchObject({ paymentStatus: 'reviewing' });
      expect(await demo.database.paymentDeclarations.findOne({ reference: transferReference })).toMatchObject({ status: 'pending' });
      expect(await demo.database.receipts.findOne({ reference: transferReference })).toBeNull();
    });

    await test.step('CLB thử khoản thiếu rồi xác nhận đủ phí', async () => {
      await openAssignment(club, 'Giao lớp và đối soát');
      await club.getByLabel('Mã giao dịch trên sao kê').fill(transferReference);
      const amount = club.getByLabel('Tiền thực nhận (đồng)');
      await amount.fill('100000');
      const confirm = club.getByRole('button', { name: 'Xác nhận đã nhận đủ phí' });
      await confirm.click();
      await expect(club.getByRole('alert')).toHaveText('Tổng số tiền thực nhận chưa đủ phí đã chốt.');
      expect(await demo.database.receipts.findOne({ reference: transferReference })).toBeNull();
      await amount.fill('480000');
      await confirm.click();
      await expect(club.getByText('Đã thanh toán', { exact: true }).first()).toBeVisible();
      const paidAssignment = await demo.database.assignments.findOne({ requestCode: orderCode, active: true });
      expect(paidAssignment).toMatchObject({ paymentStatus: 'paid', contactGrantedAt: expect.any(Date) });
      expect(await demo.database.tutoringRequests.findOne({ code: orderCode })).toMatchObject({ status: 'assigned' });
      expect(await demo.database.paymentDeclarations.findOne({ reference: transferReference })).toMatchObject({ status: 'confirmed' });
      expect(await demo.database.receipts.findOne({ reference: transferReference })).toMatchObject({
        assignmentId: paidAssignment?._id, amount: 480_000, includedInFee: true,
      });
      expect(await demo.database.paymentStatusHistory.findOne({ entityId: paidAssignment?._id, to: 'paid' })).toMatchObject({ from: 'reviewing' });

      await openAssignment(tutor, 'Lớp được giao');
      await tutor.getByRole('button', { name: 'Xem liên hệ phụ huynh' }).click();
      await expect(tutor.getByText('0900000001', { exact: true })).toBeVisible();
    });

    await test.step('CLB hủy lần giao, gia sư mất quyền mở liên hệ', async () => {
      await club.getByRole('button', { name: 'Ghi nhận hủy', exact: true }).click();
      const dialog = club.getByRole('dialog', { name: 'Hủy lần giao' });
      await dialog.getByLabel('Căn cứ hủy').fill('Phụ huynh cần đổi gia sư trong tình huống giả lập');
      await dialog.getByRole('button', { name: 'Xác nhận hủy lần giao' }).click();
      await expect(club.getByText('Đã hủy', { exact: true }).first()).toBeVisible();
      await openAssignment(tutor, 'Lớp được giao');
      await expect(tutor.getByText('Quyền xem liên hệ đã thu hồi khi hủy lần giao.')).toBeVisible();
      await expect(tutor.getByText('0900000001', { exact: true })).toHaveCount(0);
    });
  } finally {
    await Promise.all([staffContext.close(), tutorContext.close()]);
  }
});

test('Tab chi tiết đơn lớp hiển thị vừa màn hình điện thoại', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, 'clb@example.test', 'Tổng quan CLB');
  await page.getByRole('button', { name: `Xem ${orderCode}` }).click();
  const tabs = page.getByRole('tablist', { name: 'Chi tiết đơn lớp' });
  await tabs.getByRole('tab', { name: 'Lịch sử' }).click();
  await expect(page.getByRole('heading', { name: 'Lịch sử trạng thái' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
