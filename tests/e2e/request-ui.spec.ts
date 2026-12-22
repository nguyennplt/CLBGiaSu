import { expect } from '@playwright/test';
import { test } from './demo-fixture.ts';

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/auth/login', { data: { login: 'clb@example.test', password: 'DemoGiaSu!2026' } });
  await page.goto('/');
  await page.getByRole('navigation').getByText('Đơn tìm gia sư').click();
});

test('Lương bằng chữ và lịch học được giữ khi mở lại đơn trên API hiện tại', async ({ page }) => {
  await page.getByRole('button', { name: 'Ghi nhận yêu cầu' }).click();
  await page.getByLabel('Tên phụ huynh').fill('Phụ huynh mẫu');
  await page.getByLabel('Số điện thoại phụ huynh').fill('0900000000');
  await page.getByLabel('Môn học', { exact: true }).selectOption('Âm nhạc');
  await page.getByLabel('Khối lớp', { exact: true }).selectOption({ label: 'Khác' });
  await page.getByLabel('Nhập khối lớp khác').fill('Người đi làm');
  await page.getByLabel('Hình thức dạy').selectOption('online');
  await expect(page.locator('[name=parentAddress]')).toHaveCount(0);
  await page.locator('[name=monthlySalary]').fill('2040000');
  await expect(page.locator('#salary-words')).toHaveText('hai triệu không trăm bốn mươi nghìn đồng');
  await page.getByRole('button', { name: 'Thứ 3', exact: true }).click();
  await page.getByLabel('Giờ bắt đầu khung giờ 1').fill('18:30');
  await page.getByLabel('Giờ kết thúc khung giờ 1').fill('20:00');
  await page.getByRole('button', { name: 'Lưu yêu cầu nháp' }).click();
  await page.getByRole('button', { name: 'Sửa thông tin' }).click();
  await expect(page.getByLabel('Giờ bắt đầu khung giờ 1')).toHaveValue('18:30');
  await expect(page.getByLabel('Giờ kết thúc khung giờ 1')).toHaveValue('20:00');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await page.getByRole('button', { name: 'Hoàn thiện đơn' }).click();
  await page.getByRole('button', { name: 'Đăng tuyển', exact: true }).click();
  await expect(page.getByText('Đang tuyển', { exact: true })).toBeVisible();
});

test('Hai ứng viên trùng tên, nhãn mở đúng tutorId theo dữ liệu API giả lập', async ({ page }) => {
  const profiles = await (await page.request.get('/api/profiles')).json();
  const id = profiles[1]._id;
  await page.route('**/api/requests/*', async route => {
    const response = await route.fetch();
    const data = await response.json();
    data.applications = profiles.slice(0, 2).map((profile: { _id: string }, index: number) => ({
      _id: 'candidate-' + index, tutorName: 'Trùng tên', tutorId: profile._id,
      createdAt: new Date(), status: 'pending', warningCount: index,
    }));
    await route.fulfill({ response, json: data });
  });
  await page.route('**/api/profiles/' + id + '/history', route => route.fulfill({ json: [{
    _id: 'previous', requestCode: 'GS-CU', subject: 'Toán', grade: 'Lớp 8', active: false,
    events: ['resolved', 'reopened'].map(action => ({
      _id: action, caseId: 'one-case', assignmentId: 'previous', action, flagged: true,
      cause: 'Gia sư', source: 'Phụ huynh', reason: 'Tự ý đổi lịch', at: new Date(),
    })),
  }] }));
  await page.getByRole('button', { name: 'Xem GS-DEMO-01' }).click();
  await page.getByRole('tab', { name: 'Ứng viên' }).click();
  await expect(page.getByRole('button', { name: 'Trùng tên' })).toHaveCount(2);
  await page.getByRole('button', { name: 'Cần lưu ý (1)' }).click();
  await expect(page.getByRole('heading', { name: profiles[1].name, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cần lưu ý · 1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('GS-CU')).toBeVisible();
});
