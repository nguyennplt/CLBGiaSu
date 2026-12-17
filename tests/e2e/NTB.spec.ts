import { test, expect } from '@playwright/test';

// Tự động chụp minh chứng sau mỗi testcase
test.afterEach(async ({ page }, testInfo) => {
    const maTC = testInfo.title.split(' ')[0];

    await page.screenshot({
        path: `minh-chung/${maTC}.png`,
        fullPage: true
    });
});

// TC01 - Đăng ký tài khoản thành công
test('TC01 - Đăng ký tài khoản thành công', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng ký gia sư'
    }).click();

    const email = `ntb${Date.now()}@example.com`;

    await page.getByLabel('Họ và tên').fill('Nguyễn Thanh Bình');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Mật khẩu').fill('TestNTB@2026');

    await page.getByRole('button', {
        name: 'Tạo tài khoản'
    }).click();

    await expect(
        page.getByRole('heading', { name: 'Đăng nhập' })
    ).toBeVisible();

    console.log('Email kiểm thử:', email);
});
// TC02 - Đăng ký bằng email đã tồn tại
test('TC02 - Đăng ký bằng email đã tồn tại', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng ký gia sư'
    }).click();

    await page.getByLabel('Họ và tên').fill('Nguyễn Thanh Bình');
    await page.getByLabel('Email').fill('ntb1797431912202@example.com');
    await page.getByLabel('Mật khẩu').fill('TestNTB@2026');

    await page.getByRole('button', {
        name: 'Tạo tài khoản'
    }).click();

    await expect(
    page.getByText('Dữ liệu này đã được ghi nhận. Hãy tải lại để kiểm tra.')
    ).toBeVisible();
});
// TC03 - Đăng nhập thành công theo đúng vai trò
for (const [maTC, username, password, heading] of [
    ['TC03a', 'admin', 'cnpmnexus123', 'Tổng quan CLB'],
    ['TC03b', 'ntb1797431912202@example.com', 'TestNTB@2026', 'Xin chào, Nguyễn Thanh Bình'],
]) {
    test(`${maTC} - Đăng nhập thành công với tài khoản ${username}`,
        async ({ page }) => {

        await page.goto('http://127.0.0.1:3000');

        await page.getByRole('button', {
            name: 'Đăng nhập', exact: true
        }).click();

        await page.getByLabel(
            'Tên đăng nhập, email hoặc số điện thoại'
        ).fill(username);

        await page.getByLabel('Mật khẩu').fill(password);

        await page.getByRole('button', {
            name: 'Đăng nhập', exact: true
        }).click();

        await expect(
            page.getByRole('heading', {
                name: heading, exact: true
            })
        ).toBeVisible();
    });
}
// TC04 - Đăng nhập sai mật khẩu
test('TC04 - Đăng nhập sai mật khẩu', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu').fill('SaiMatKhau@123');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await expect(
        page.getByText('Thông tin đăng nhập không hợp lệ hoặc tài khoản đã bị khóa.')
    ).toBeVisible();
});
// TC06 - Gửi hồ sơ thiếu thông tin bắt buộc
test('TC06 - Gửi hồ sơ thiếu thông tin bắt buộc', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu').fill(process.env.GS_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở hồ sơ gia sư
    await page.getByRole('button', {
        name: 'Hồ sơ gia sư', exact: true
    }).click();

    // Cố tình bỏ trống môn có thể dạy
    await page.getByLabel('Trình độ')
        .fill('Sinh viên năm 3');

    await page.getByLabel('Kinh nghiệm')
        .fill('Có 2 năm kinh nghiệm gia sư môn Toán.');

    // Gửi hồ sơ
    await page.getByRole('button', {
        name: 'Gửi hồ sơ xét duyệt'
    }).click();

    // Kiểm tra trường bị bỏ trống
   await expect(
    page.getByLabel('Môn có thể dạy')
    ).toHaveValue('');

    const thieuMonDay = await page
    .getByLabel('Môn có thể dạy')
    .evaluate((el: HTMLInputElement) => el.validity.valueMissing);

expect(thieuMonDay).toBe(true);
});
// TC05 - Gửi hồ sơ gia sư hợp lệ
test('TC05 - Gửi hồ sơ gia sư hợp lệ', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.GS_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở hồ sơ gia sư
    await page.getByRole('button', {
        name: 'Hồ sơ gia sư', exact: true
    }).click();

    // Nhập thông tin hồ sơ
    await page.getByLabel('Môn có thể dạy')
        .fill('Toán');

    await page.getByLabel('Trình độ')
        .fill('Sinh viên năm 3');

    await page.getByLabel('Kinh nghiệm')
        .fill('Có 2 năm kinh nghiệm gia sư môn Toán.');

    await page.getByLabel('Mô tả minh chứng')
        .fill('Ảnh minh chứng phục vụ kiểm thử.');

    // Tận dụng ảnh TC01
    await page.locator('input[type="file"]')
        .setInputFiles('minh-chung/TC01.png');

    // Gửi hồ sơ xét duyệt
    await page.getByRole('button', {
        name: 'Gửi hồ sơ xét duyệt'
    }).click();

    // Kiểm tra trạng thái hồ sơ
    await expect(
        page.getByText(/chờ duyệt|chờ xét duyệt/i).first()
    ).toBeVisible();
});
// TC08a - CLB yêu cầu bổ sung hồ sơ
test('TC08a - CLB yêu cầu bổ sung hồ sơ', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách hồ sơ
    await page.getByRole('button', {
        name: 'Hồ sơ gia sư', exact: true
    }).click();

    // Tìm đúng hồ sơ gia sư
    const hoSo = page.getByRole('row')
        .filter({ hasText: 'Nguyễn Thanh Bình' })
        .filter({ hasText: 'Chờ duyệt' });

    await expect(hoSo).toHaveCount(1);

    await hoSo.getByText('Xem hồ sơ').click();

    // Mở phần yêu cầu bổ sung
    await page.getByText(
        'Yêu cầu bổ sung hoặc từ chối'
    ).click();

    // Chọn quyết định
    await page.locator('select').filter({
        has: page.locator('option', {
            hasText: 'Yêu cầu bổ sung'
        })
    }).selectOption({ label: 'Yêu cầu bổ sung' });

    // Nhập lý do
    const lyDo =
        'Vui lòng bổ sung thông tin về hình thức giảng dạy.';

    await page.getByLabel('Lý do').fill(lyDo);

    // Lưu quyết định
    await page.getByRole('button', {
        name: 'Lưu quyết định'
    }).click();

    // Kiểm tra trạng thái
    await expect(
        page.getByText('Yêu cầu bổ sung', { exact: true })
            .filter({ visible: true })
    ).toBeVisible();

    // Kiểm tra lý do đã lưu
    await expect(
        page.getByText(lyDo, { exact: true })
    ).toBeVisible();

    // Cuộn lên đầu trang để chụp minh chứng
    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC08b - Gia sư bổ sung và gửi lại hồ sơ
test('TC08b - Gia sư bổ sung và gửi lại hồ sơ', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập gia sư
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.GS_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở hồ sơ gia sư
    await page.getByRole('button', {
        name: 'Hồ sơ gia sư', exact: true
    }).click();

    // Kiểm tra yêu cầu bổ sung từ CLB
    await expect(
        page.getByText('CLB yêu cầu bổ sung thông tin hồ sơ')
    ).toBeVisible();

    // Bổ sung kinh nghiệm giảng dạy
    const kinhNghiem =
        'Có 2 năm kinh nghiệm gia sư môn Toán cho học sinh lớp 6, lớp 7 và lớp 8.';

    await page.getByLabel('Kinh nghiệm').fill(kinhNghiem);

    // Gửi lại hồ sơ
    await page.getByRole('button', {
        name: 'Gửi hồ sơ xét duyệt'
    }).click();

    // Kiểm tra trạng thái chờ duyệt
    await expect(
        page.getByText('Chờ duyệt', { exact: true })
    ).toBeVisible();

    // Kiểm tra thông tin đã cập nhật
    await expect(
        page.getByText(kinhNghiem, { exact: true })
    ).toBeVisible();

    // Kiểm tra minh chứng vẫn được giữ lại
    await expect(
        page.getByText('Tải ảnh minh chứng')
    ).toBeVisible();

    // Cuộn lên đầu trang để chụp minh chứng
    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC07 - Phê duyệt hồ sơ gia sư
test('TC07 - Phê duyệt hồ sơ gia sư', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách hồ sơ
    await page.getByRole('button', {
        name: 'Hồ sơ gia sư', exact: true
    }).click();

    // Tìm hồ sơ Nguyễn Thanh Bình
    const hoSo = page.getByRole('row')
        .filter({ hasText: 'Nguyễn Thanh Bình' })
        .filter({ hasText: 'Chờ duyệt' });

    await expect(hoSo).toHaveCount(1);

    await hoSo.getByText('Xem hồ sơ').click();

    // Kiểm tra đúng hồ sơ kiểm thử
    await expect(
        page.getByText('Ảnh minh chứng phục vụ kiểm thử.')
    ).toBeVisible();

    // Phê duyệt hồ sơ
    await page.getByRole('button', {
        name: 'Duyệt hồ sơ', exact: true
    }).click();

    // Kiểm tra trạng thái sau khi duyệt
    await expect(
        page.getByText('Đã duyệt', { exact: true })
            .filter({ visible: true })
    ).toBeVisible();

    // Cuộn lên đầu trang để chụp minh chứng
    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC09 - Tạo đơn tìm gia sư
test('TC09 - Tạo đơn tìm gia sư', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở chức năng quản lý đơn
    await page.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    // Ghi nhận yêu cầu
    await page.getByRole('button', {
        name: 'Ghi nhận yêu cầu'
    }).click();

    // Nhập thông tin phụ huynh
    await page.getByLabel('Tên phụ huynh')
        .fill('Phụ huynh kiểm thử NTB');

    await page.getByLabel('Số điện thoại phụ huynh')
        .fill(process.env.TEST_PHONE!);

    await page.getByLabel('Địa chỉ dạy chi tiết')
        .fill('Địa chỉ kiểm thử NTB, Quận 8, TP.HCM');

    // Nhập thông tin lớp học
    await page.getByLabel('Môn học')
        .fill('Toán');

    await page.getByLabel('Khối lớp')
        .fill('Lớp 8');

    await page.getByLabel('Khu vực công khai')
        .fill('Quận 8');

    await page.locator('select').filter({
        has: page.locator('option', {
            hasText: 'Trực tiếp'
        })
    }).selectOption({ label: 'Trực tiếp' });

    await page.getByLabel('Lịch học dự kiến')
        .fill('Thứ 3 và Thứ 5 - 18:30');

    await page.getByLabel('Lương tháng')
        .fill('2400000');

    await page.getByLabel('Yêu cầu đối với gia sư')
        .fill('Gia sư có kinh nghiệm dạy Toán THCS.');

    // Lưu yêu cầu
    await page.getByRole('button', {
        name: 'Lưu yêu cầu nháp'
    }).click();

    // Kiểm tra trạng thái đơn
    await expect(
        page.getByText('Nháp', { exact: true })
            .filter({ visible: true })
    ).toBeVisible();

    // Cuộn lên đầu trang để chụp minh chứng
    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC10 - Cập nhật thông tin đơn tìm gia sư
test('TC10 - Cập nhật thông tin đơn tìm gia sư', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách đơn
    await page.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    // Tìm đúng đơn đã tạo ở TC09
    const don = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(don).toHaveCount(1);

    await don.getByText('Chi tiết').click();

    // Mở biểu mẫu chỉnh sửa
    await page.getByRole('button', {
        name: 'Sửa thông tin'
    }).click();

    // Kiểm tra lịch học ban đầu
    const lichHoc = page.getByLabel('Lịch học dự kiến');

    await expect(lichHoc).toHaveValue(
        'Thứ 3 và Thứ 5 - 18:30'
    );

    // Cập nhật lịch học
    const lichMoi = 'Thứ 2 và Thứ 4 - 19:00';

    await lichHoc.fill(lichMoi);

    // Lưu thay đổi
    await page.getByRole('button', {
        name: 'Lưu thay đổi'
    }).click();

    // Kiểm tra lịch học mới
    await expect(
        page.getByText(lichMoi, { exact: true })
    ).toBeVisible();

    // Kiểm tra trạng thái đơn
    await expect(
        page.getByText('Nháp', { exact: true })
    ).toBeVisible();

    // Cuộn lên đầu trang để chụp minh chứng
    await page.evaluate(() => window.scrollTo(0, 0));
});
// Chuẩn bị dữ liệu kiểm thử - Gia sư B
test('SETUP01 - Tạo tài khoản gia sư B', async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng ký gia sư'
    }).click();

    await page.getByLabel('Họ và tên')
        .fill('Nguyễn Minh Anh');

    await page.getByLabel('Email')
        .fill('ntb.giasub2026@example.com');

    await page.getByLabel('Mật khẩu')
        .fill('TestGSB@2026');

    await page.getByRole('button', {
        name: 'Tạo tài khoản'
    }).click();

    await expect(
        page.getByText('Đã tạo tài khoản. Bạn có thể đăng nhập.')
    ).toBeVisible();
});
// TC11 - Gia sư chưa được duyệt hồ sơ ứng tuyển nhận lớp
test('TC11 - Gia sư chưa được duyệt hồ sơ ứng tuyển nhận lớp',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập gia sư B
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb.giasub2026@example.com');

    await page.getByLabel('Mật khẩu')
        .fill('TestGSB@2026');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách lớp đang tuyển
    await page.getByRole('button', {
        name: 'Lớp đang tuyển', exact: true
    }).click();

    // Tìm đúng lớp đã tạo ở TC09
    const maLop = page.getByText('GS-98D29BBD', {
        exact: true
    });

    await expect(maLop).toBeVisible();

        // Mở chi tiết lớp
    const lop = maLop.locator(
        'xpath=ancestor::*[.//*[normalize-space(.)="Chi tiết"]][1]'
    );

    await lop.getByText('Chi tiết', {
        exact: true
    }).click();

    // Kiểm tra đã mở đúng lớp
    await expect(
        page.getByRole('button', {
            name: 'Ứng tuyển nhận lớp', exact: true
        })
    ).toBeVisible();

    await expect(
        page.getByText('GS-98D29BBD', { exact: true })
    ).toBeVisible();

    // Nhấn ứng tuyển
    await page.getByRole('button', {
        name: 'Ứng tuyển nhận lớp', exact: true
    }).click();

    // Kiểm tra thông báo không đủ điều kiện
    await expect(
        page.getByText(
            'Hồ sơ gia sư cần được CLB duyệt trước khi ứng tuyển.',
            { exact: true }
        )
    ).toBeVisible();
});
// TC12 - Gia sư A ứng tuyển nhận lớp thành công
test('TC12 - Gia sư A ứng tuyển nhận lớp thành công',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập gia sư A
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.GS_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách lớp đang tuyển
    await page.getByRole('button', {
        name: 'Lớp đang tuyển', exact: true
    }).click();

    // Tìm đúng mã lớp
    const maLop = page.getByText('GS-98D29BBD', {
        exact: true
    });

    await expect(maLop).toBeVisible();

    // Mở chi tiết lớp
    const lop = maLop.locator(
        'xpath=ancestor::*[.//*[normalize-space(.)="Chi tiết"]][1]'
    );

    await lop.getByText('Chi tiết', {
        exact: true
    }).click();

    // Kiểm tra đúng lớp
    await expect(maLop).toBeVisible();

    // Ứng tuyển nhận lớp
    await page.getByRole('button', {
        name: 'Ứng tuyển nhận lớp', exact: true
    }).click();

    // Kiểm tra kết quả ứng tuyển
    await expect(
        page.getByText(
            /đã ứng tuyển|ứng tuyển thành công|đã gửi ứng tuyển|chờ xét chọn/i
        ).first()
    ).toBeVisible();

    // Cuộn lên đầu trang để chụp minh chứng
    await page.evaluate(() => window.scrollTo(0, 0));
});
// Chuẩn bị dữ liệu - Nộp và duyệt hồ sơ gia sư B
test('SETUP02 - Nộp và duyệt hồ sơ gia sư B', async ({ page }) => {

    // Đăng nhập gia sư B
    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb.giasub2026@example.com');

    await page.getByLabel('Mật khẩu')
        .fill('TestGSB@2026');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Nộp hồ sơ gia sư B
    await page.getByRole('button', {
        name: 'Hồ sơ gia sư', exact: true
    }).click();

    await page.getByLabel('Môn có thể dạy')
        .fill('Toán');

    await page.getByLabel('Trình độ')
        .fill('Sinh viên năm 4');

    await page.getByLabel('Kinh nghiệm')
        .fill('Có 3 năm kinh nghiệm dạy Toán THCS.');

    await page.getByLabel('Mô tả minh chứng')
        .fill('Minh chứng kiểm thử gia sư B - NTB.');

    await page.locator('input[type="file"]')
        .setInputFiles('minh-chung/TC01.png');

    await page.getByRole('button', {
        name: 'Gửi hồ sơ xét duyệt'
    }).click();

    await expect(
        page.getByText('Chờ duyệt', { exact: true })
    ).toBeVisible();

    // Đăng xuất gia sư B
    await page.getByRole('button', {
        name: 'Đăng xuất'
    }).click();

    // Đăng nhập quản lý CLB
    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Tìm hồ sơ gia sư B
    await page.getByRole('button', {
        name: 'Hồ sơ gia sư', exact: true
    }).click();

    const hoSoB = page.getByRole('row')
        .filter({ hasText: 'Nguyễn Minh Anh' })
        .filter({ hasText: 'Chờ duyệt' });

    await expect(hoSoB).toHaveCount(1);

    await hoSoB.getByText('Xem hồ sơ').click();

    // Xác nhận đúng hồ sơ kiểm thử
    await expect(
        page.getByText('Minh chứng kiểm thử gia sư B - NTB.')
    ).toBeVisible();

    // Phê duyệt hồ sơ
    await page.getByRole('button', {
        name: 'Duyệt hồ sơ', exact: true
    }).click();

    await expect(
        page.getByText('Đã duyệt', { exact: true })
            .filter({ visible: true })
    ).toBeVisible();
});
// TC13 - Gia sư B ứng tuyển cùng một lớp
test('TC13 - Gia sư B ứng tuyển cùng một lớp',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập gia sư B
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb.giasub2026@example.com');

    await page.getByLabel('Mật khẩu')
        .fill('TestGSB@2026');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách lớp đang tuyển
    await page.getByRole('button', {
        name: 'Lớp đang tuyển', exact: true
    }).click();

    // Tìm đúng lớp gia sư A đã ứng tuyển
    const maLop = page.getByText('GS-98D29BBD', {
        exact: true
    });

    await expect(maLop).toBeVisible();

    // Mở chi tiết lớp
    const lop = maLop.locator(
        'xpath=ancestor::*[.//*[normalize-space(.)="Chi tiết"]][1]'
    );

    await lop.getByText('Chi tiết', {
        exact: true
    }).click();

    // Kiểm tra đúng mã lớp
    await expect(maLop).toBeVisible();

    // Gia sư B ứng tuyển
    await page.getByRole('button', {
        name: 'Ứng tuyển nhận lớp', exact: true
    }).click();

    // Kiểm tra ứng tuyển thành công
    await expect(
        page.getByText('Đã gửi ứng tuyển.', {
            exact: true
        })
    ).toBeVisible();

    // Kiểm tra thông tin phụ huynh vẫn được bảo mật
    await expect(
        page.getByText('Bảo mật thông tin phụ huynh')
    ).toBeVisible();

    await expect(
        page.getByText('Phụ huynh kiểm thử NTB')
    ).toHaveCount(0);

    // Cuộn lên đầu trang để chụp minh chứng
    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC14 - Ngăn gia sư ứng tuyển trùng lớp
test('TC14 - Ngăn gia sư ứng tuyển trùng lớp',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập gia sư A
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.GS_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách lớp đang tuyển
    await page.getByRole('button', {
        name: 'Lớp đang tuyển', exact: true
    }).click();

    // Tìm lớp đã ứng tuyển
    const maLop = page.getByText('GS-98D29BBD', {
        exact: true
    });

    await expect(maLop).toBeVisible();

    const lop = maLop.locator(
        'xpath=ancestor::*[.//*[normalize-space(.)="Chi tiết"]][1]'
    );

    await lop.getByText('Chi tiết', {
        exact: true
    }).click();

       // Thử ứng tuyển lần thứ hai
    await page.getByRole('button', {
        name: 'Ứng tuyển nhận lớp', exact: true
    }).click();

    // Kiểm tra thông báo khi ứng tuyển trùng
    await expect(
        page.getByText(
            'Dữ liệu này đã được ghi nhận. Hãy tải lại để kiểm tra.',
            { exact: true }
        )
    ).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC15 - Xác nhận giao lớp cho gia sư A
test('TC15 - Xác nhận giao lớp cho gia sư A',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách đơn
    await page.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    // Tìm đúng mã lớp
    const don = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(don).toHaveCount(1);

    await don.getByText('Chi tiết').click();

    // Mở danh sách ứng viên
    await page.getByText('Xem ứng viên', {
        exact: true
    }).click();

    // Kiểm tra hai ứng viên
    await expect(
        page.getByText('Nguyễn Thanh Bình', { exact: true })
    ).toHaveCount(1);

    await expect(
        page.getByText('Nguyễn Minh Anh', { exact: true })
    ).toHaveCount(1);

    // Tìm đúng gia sư A
    const giaSuA = page.getByText('Nguyễn Thanh Bình', {
        exact: true
    }).locator(
        'xpath=ancestor::*[.//button[contains(., "Xác nhận giao lớp")]][1]'
    );

    // Kiểm tra ứng viên đã được chấp thuận
    await expect(
        giaSuA.getByText('Chấp thuận', { exact: true })
    ).toBeVisible();

        // Xác nhận giao lớp
    await giaSuA.getByRole('button', {
        name: 'Xác nhận giao lớp', exact: true
    }).click();

    // Kiểm tra đúng đơn và gia sư
    await expect(
        page.getByText(/Giao đơn GS-98D29BBD cho Nguyễn Thanh Bình/)
    ).toBeVisible();

    // Nhập tỷ lệ phí nhận lớp
    await page.getByRole('spinbutton').fill('20');

    // Xác nhận gia sư đồng ý nhận lớp
    await page.getByRole('checkbox', {
        name: 'Gia sư đã đồng ý nhận lớp'
    }).check();

    // Giao lớp và chốt phí
    await page.getByRole('button', {
        name: 'Giao lớp và chốt phí'
    }).click();

        // Kiểm tra giao lớp thành công
    await expect(
        page.getByText('Phí nhận lớp', {
            exact: true
        })
    ).toBeVisible();

    // Kiểm tra trạng thái thanh toán
    await expect(
        page.getByText('Chưa thanh toán', {
            exact: true
        }).first()
    ).toBeVisible();

    // Cuộn lên đầu trang để chụp minh chứng
    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC15 - Xác minh kết quả giao lớp đã lưu
test('TC15_VERIFY - Xác minh kết quả giao lớp cho gia sư A',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách giao lớp
    await page.getByRole('button', {
        name: 'Giao lớp và đối soát', exact: true
    }).click();

    // Tìm đúng lần giao
    const lanGiao = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lanGiao).toHaveCount(1);

    // Kiểm tra gia sư được giao
    await expect(lanGiao).toContainText('Nguyễn Thanh Bình');

    // Kiểm tra trạng thái thanh toán
    await expect(lanGiao).toContainText('Chưa thanh toán');

    // Kiểm tra phí đã chốt
    await expect(lanGiao).toContainText('480.000');

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC17 - Kiểm tra tính phí nhận lớp
test('TC17 - Kiểm tra tính phí nhận lớp',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở giao lớp và đối soát
    await page.getByRole('button', {
        name: 'Giao lớp và đối soát', exact: true
    }).click();

    // Tìm đúng lần giao
    const lanGiao = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lanGiao).toHaveCount(1);

    await lanGiao.getByText('Mở lần giao').click();

    // Tính phí nhận lớp dự kiến
    const luongThang = 2400000;
    const tyLePhi = 20;
    const phiNhanLop = luongThang * tyLePhi / 100;

    // Kiểm tra lương đã chốt
    await expect(
        page.getByText(/^2\.400\.000\s*₫?đ?$/)
    ).toBeVisible();

    // Kiểm tra tỷ lệ phí
    await expect(
        page.getByText('20%', { exact: true })
    ).toBeVisible();

    // Kiểm tra phí phải nộp
    const oPhi = page.getByText('Phí phải nộp', {
        exact: true
    }).locator('..');

    await expect(oPhi).toContainText(
        phiNhanLop.toLocaleString('vi-VN')
    );

    console.log('Lương tháng:', luongThang);
    console.log('Tỷ lệ phí:', tyLePhi + '%');
    console.log('Phí nhận lớp dự kiến:', phiNhanLop);

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC16 - Ngăn giao lớp đồng thời cho hai gia sư
test('TC16 - Ngăn giao lớp đồng thời cho hai gia sư',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách đơn
    await page.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    // Tìm đúng đơn đã giao
    const don = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(don).toHaveCount(1);

    await don.getByText('Chi tiết').click();

    // Kiểm tra trạng thái đơn
    await expect(
        page.getByText('Chờ thanh toán', {
            exact: true
        })
    ).toBeVisible();

    // Mở danh sách ứng viên
    await page.getByText(/^Ứng viên\s*2$/).click();

    // Kiểm tra số lượng ứng viên
    await expect(
        page.getByText('2 hồ sơ', { exact: true })
    ).toBeVisible();

    // Kiểm tra gia sư A đã được chấp thuận
    const giaSuA = page.getByText('Nguyễn Thanh Bình', {
        exact: true
    }).locator(
        'xpath=ancestor::*[.//*[normalize-space(.)="Xem hồ sơ gia sư"]][1]'
    );

    await expect(
        giaSuA.getByText('Chấp thuận', { exact: true })
    ).toBeVisible();

    // Kiểm tra gia sư B
    const giaSuB = page.getByText('Nguyễn Minh Anh', {
        exact: true
    }).locator(
        'xpath=ancestor::*[.//*[normalize-space(.)="Xem hồ sơ gia sư"]][1]'
    );

    await expect(
        giaSuB.getByText('Chờ xét duyệt', { exact: true })
    ).toBeVisible();

    // Không cho phép chấp thuận gia sư B
    await expect(
        giaSuB.getByRole('button', {
            name: 'Chấp thuận', exact: true
        })
    ).toHaveCount(0);

    // Không cho phép giao lớp cho gia sư B
    await expect(
        giaSuB.getByRole('button', {
            name: 'Xác nhận giao lớp', exact: true
        })
    ).toHaveCount(0);

    // Kiểm tra chỉ có một lần giao
    await expect(
        page.getByText(/^Lần giao\s*1$/)
    ).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC18a - Khai báo thanh toán chưa đủ phí nhận lớp
test('TC18a - Khai báo thanh toán chưa đủ phí nhận lớp',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập gia sư A
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.GS_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách lớp được giao
    await page.getByRole('button', {
        name: 'Lớp được giao', exact: true
    }).click();

       // Tìm đúng lớp được giao
    const lanGiao = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lanGiao).toHaveCount(1);

    // Kiểm tra trạng thái trước khi thanh toán
    await expect(lanGiao).toContainText('Chưa thanh toán');

    // Mở chi tiết lần giao
    await lanGiao.getByText('Mở lần giao').click();
    // Kiểm tra phí phải nộp
    await expect(
        page.getByText('Phí phải nộp', {
            exact: true
        }).locator('..')
    ).toContainText('480.000');

    // Khai báo giao dịch kiểm thử
    await page.getByLabel('Mã tham chiếu')
        .fill('TESTNTB18');

    await page.getByLabel('Số tiền chuyển')
        .fill('100000');

    await page.getByLabel('Ngày chuyển')
        .fill('2026-12-16');

    await page.getByLabel('Mô tả minh chứng')
        .fill('Giao dịch giả lập kiểm thử - chưa đủ phí.');

    // Tải ảnh mẫu phục vụ kiểm thử
    await page.locator('input[type="file"]')
        .setInputFiles('minh-chung/TC01.png');

    // Gửi khai báo
    await page.getByRole('button', {
        name: 'Gửi khai báo', exact: true
    }).click();

    // Kiểm tra khai báo đã được ghi nhận
    await expect(
        page.getByText(/TESTNTB18/).first()
    ).toBeVisible();

    // Kiểm tra thông tin phụ huynh vẫn bị khóa
    await expect(
        page.getByText(/Liên hệ sẽ mở sau khi CLB đối soát/)
    ).toBeVisible();

    await expect(
        page.getByText('Phụ huynh kiểm thử NTB')
    ).toHaveCount(0);

    await expect(
        page.getByText('0114459204')
    ).toHaveCount(0);

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC18b - Đối soát khi chưa nhận đủ phí
test('TC18b - Không cho xác nhận khi chưa nhận đủ phí',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở giao lớp và đối soát
    await page.getByRole('button', {
        name: 'Giao lớp và đối soát', exact: true
    }).click();

    // Tìm đúng lần giao
    const lanGiao = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lanGiao).toHaveCount(1);
    await expect(lanGiao).toContainText('Chờ xác nhận');

    await lanGiao.getByText('Mở lần giao').click();

    // Kiểm tra đúng khai báo
    await expect(
        page.getByText(/TESTNTB18.*100\.000/)
    ).toBeVisible();

    // Kiểm tra phí phải nộp
    await expect(
        page.getByText('Phí phải nộp', {
            exact: true
        }).locator('..')
    ).toContainText('480.000');

    // Nhập dữ liệu đối soát giả lập
    await page.getByLabel('Mã giao dịch trên sao kê')
        .fill('TESTNTB18');

    const tienThucNhan = page.getByLabel('Tiền thực nhận');

    await tienThucNhan.fill('100000');

    await page.getByLabel('Ngày thực nhận')
        .fill('2026-12-16');

    // Thử xác nhận khi chưa đủ phí
    const nutXacNhan = page.getByRole('button', {
        name: 'Xác nhận đã nhận đủ phí'
    });

    if (await nutXacNhan.isEnabled()) {
        await nutXacNhan.click();

        // Kiểm tra trình duyệt có chặn số tiền không hợp lệ
        const khongHopLe = await tienThucNhan.evaluate(
            (el: HTMLInputElement) => !el.validity.valid
        );

        if (!khongHopLe) {
            // Kiểm tra cảnh báo từ hệ thống
            await expect(
                page.getByText(
                    /chưa đủ phí|không đủ phí|phải bằng.*480|số tiền.*không khớp|thực nhận.*phải bằng/i
                ).first()
            ).toBeVisible();
        }
    } else {
        await expect(nutXacNhan).toBeDisabled();
    }

    // Quay lại danh sách để kiểm tra trạng thái đã lưu
    await page.getByRole('button', {
        name: 'Giao lớp và đối soát', exact: true
    }).click();

    await expect(lanGiao).toContainText('Chờ xác nhận');

    await lanGiao.getByText('Mở lần giao').click();

    await expect(
        page.getByText(/TESTNTB18.*100\.000/)
    ).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC18c - Kiểm tra quyền xem thông tin khi chưa đủ phí
test('TC18c - Chưa đủ phí không được xem liên hệ phụ huynh',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập gia sư A
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.GS_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở lớp được giao
    await page.getByRole('button', {
        name: 'Lớp được giao', exact: true
    }).click();

    const lanGiao = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lanGiao).toHaveCount(1);
    await expect(lanGiao).toContainText('Chờ xác nhận');

    await lanGiao.getByText('Mở lần giao').click();

    // Kiểm tra khai báo thanh toán
    await expect(
        page.getByText(/TESTNTB18.*100\.000/)
    ).toBeVisible();

    // Kiểm tra thông báo khóa liên hệ
    await expect(
        page.getByText(/Liên hệ sẽ mở sau khi CLB đối soát/)
    ).toBeVisible();

    // Kiểm tra thông tin phụ huynh không hiển thị
    await expect(
        page.getByText('Phụ huynh kiểm thử NTB')
    ).toHaveCount(0);

    await expect(
        page.getByText('0114459204')
    ).toHaveCount(0);

    await expect(
        page.getByText('Địa chỉ kiểm thử NTB')
    ).toHaveCount(0);

    await page.evaluate(() => window.scrollTo(0, 0));
});
// SETUP03 - Bác khai báo thanh toán chưa đủ phí
test('SETUP03 - Bác khai báo thanh toán chưa đủ phí',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách giao lớp
    await page.getByRole('button', {
        name: 'Giao lớp và đối soát', exact: true
    }).click();

    // Tìm đúng lớp kiểm thử
    const lop = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lop).toHaveCount(1);
    await expect(lop).toContainText('Nguyễn Thanh Bình');
    await expect(lop).toContainText('Chờ xác nhận');

    await lop.getByText('Mở lần giao').click();

    // Kiểm tra đúng giao dịch giả lập
    await expect(
        page.getByText(/TESTNTB18.*100\.000/)
    ).toBeVisible();

    // Mở chức năng bác khai báo
    await page.getByText('Bác khai báo', {
        exact: true
    }).click();

    // Nhập lý do
    await page.getByLabel('Lý do', {
        exact: true
    }).fill(
        'Giao dịch kiểm thử TESTNTB18 chưa đủ phí nhận lớp. ' +
        'Số tiền khai báo 100.000 đồng, phí phải nộp 480.000 đồng.'
    );

    // Lưu lý do bác
    await page.getByRole('button', {
        name: 'Lưu lý do bác', exact: true
    }).click();

    // Kiểm tra lý do đã được ghi nhận
    await expect(
        page.getByText(/Giao dịch kiểm thử TESTNTB18 chưa đủ phí/)
    ).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC19 - CLB xác nhận đã thu đủ phí, hoàn tất bàn giao
// cho gia sư được chọn
test('TC19 - CLB xác nhận đã thu đủ phí, hoàn tất bàn giao cho gia sư được chọn',
    async ({ page, browser }) => {

    test.setTimeout(60000);

    // Bước 1: Gia sư A đăng nhập
    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.GS_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở lớp được giao
    await page.getByRole('button', {
        name: 'Lớp được giao', exact: true
    }).click();

    const lop = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lop).toHaveCount(1);
    await expect(lop).toContainText('Nguyễn Thanh Bình');

    await lop.getByText('Mở lần giao').click();

    // Bước 2: Khai báo đủ phí nhận lớp
    await expect(
        page.getByText('Phí phải nộp', { exact: true })
            .locator('..')
    ).toContainText('480.000');

    await expect(
        page.getByText(/TESTNTB19\b/)
    ).toHaveCount(0);

    const homNay = new Date().toLocaleDateString('sv-SE', {
        timeZone: 'Asia/Ho_Chi_Minh'
    });

    await page.getByLabel('Mã tham chiếu')
        .fill('TESTNTB19');

    await page.getByLabel('Số tiền chuyển')
        .fill('480000');

    await page.getByLabel('Ngày chuyển')
        .fill(homNay);

    await page.getByLabel('Mô tả minh chứng')
        .fill('Giao dịch giả lập kiểm thử TC19 - đủ phí nhận lớp.');

    await page.locator('input[type="file"]')
        .setInputFiles('minh-chung/TC01.png');

    await page.getByRole('button', {
        name: 'Gửi khai báo', exact: true
    }).click();

    await expect(
        page.getByText(/TESTNTB19.*480\.000/)
    ).toBeVisible();

    // Bước 3: CLB đăng nhập để đối soát
    const admin = await browser.newPage();

    await admin.goto('http://127.0.0.1:3000');

    await admin.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await admin.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await admin.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await admin.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await admin.getByRole('button', {
        name: 'Giao lớp và đối soát', exact: true
    }).click();

    const lanGiao = admin.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lanGiao).toHaveCount(1);
    await expect(lanGiao).toContainText('Nguyễn Thanh Bình');
    await expect(lanGiao).toContainText('Chờ xác nhận');

    await lanGiao.getByText('Mở lần giao').click();

    await expect(
        admin.getByText(/TESTNTB19.*480\.000/)
    ).toBeVisible();

    // Bước 4: Xác nhận đã nhận đủ phí giả lập
    await admin.getByLabel('Mã giao dịch trên sao kê')
        .fill('TESTNTB19');

    await admin.getByLabel('Tiền thực nhận')
        .fill('480000');

    await admin.getByLabel('Ngày thực nhận')
        .fill(homNay);

    await admin.getByRole('button', {
        name: 'Xác nhận đã nhận đủ phí', exact: true
    }).click();

    await expect(
        admin.getByRole('button', {
            name: 'Xác nhận đã nhận đủ phí', exact: true
        })
    ).toBeHidden();

    // Bước 5: Kiểm tra đơn chuyển sang Đã giao
    await admin.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    const don = admin.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(don).toHaveCount(1);

    await expect(
        don.getByText('Đã giao', { exact: true })
    ).toBeVisible();

    // Chụp minh chứng trạng thái đơn
    await admin.screenshot({
        path: 'minh-chung/TC19-don.png',
        fullPage: true
    });

    await admin.close();

    // Bước 6: Gia sư kiểm tra thông tin phụ huynh
    await page.bringToFront();

    await page.getByRole('button', {
        name: 'Lớp được giao', exact: true
    }).click();

    await lop.getByText('Mở lần giao').click();
// Mở thông tin liên hệ phụ huynh
await page.getByRole('button', {
    name: /xem.*liên hệ|mở.*liên hệ/i
}).click();
    // Kiểm tra tên phụ huynh
    await expect(
        page.getByText('Phụ huynh kiểm thử NTB')
    ).toBeVisible();

    // Kiểm tra số điện thoại
    await expect(
        page.getByText('0114459204')
    ).toBeVisible();

    // Kiểm tra địa chỉ
    await expect(
        page.getByText('Địa chỉ kiểm thử NTB')
    ).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC26 - Chọn kỳ không phát sinh giao dịch
test('TC26 - Chọn kỳ không phát sinh giao dịch',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở báo cáo thống kê
    await page.getByRole('button', {
        name: 'Báo cáo thống kê', exact: true
    }).click();

    // Xác định ô tổng thực thu
    const thucThu = page.getByText('Thực thu', {
        exact: true
    }).locator('..');

    // Kiểm tra ban đầu có dữ liệu thực thu
    await expect(thucThu).toContainText(/[1-9]/);

    // Chọn kỳ không phát sinh giao dịch
    await page.getByLabel('Từ ngày')
        .fill('2026-11-01');

    await page.getByLabel('Đến ngày')
        .fill('2026-11-30');

    await page.getByRole('button', {
        name: 'Áp dụng', exact: true
    }).click();

    // Kiểm tra tổng thực thu bằng 0
    // và không giữ số liệu trước đó
    await expect(thucThu).toHaveText(
        /^\s*Thực thu\s*0\s*[₫đ]\s*$/
    );

    // Kiểm tra thông báo không có dữ liệu
    await expect(
        page.getByText('Không có dữ liệu phù hợp.', {
            exact: true
        })
    ).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC27 - Gia sư yêu cầu xuất báo cáo quản lý
test('TC27 - Gia sư yêu cầu xuất báo cáo quản lý',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập gia sư A
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.GS_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Kiểm tra đăng nhập đúng tài khoản gia sư
    await expect(
        page.getByText('Xin chào, Nguyễn Thanh Bình', {
            exact: true
        })
    ).toBeVisible();

    // Kiểm tra giao diện không có chức năng quản lý
    await expect(
        page.getByRole('button', {
            name: 'Báo cáo thống kê', exact: true
        })
    ).toHaveCount(0);

    await expect(
        page.getByRole('link', {
            name: 'Xuất Excel', exact: true
        })
    ).toHaveCount(0);

    // Gia sư yêu cầu xuất báo cáo bằng phiên đăng nhập hiện tại
    const response = await page.request.get(
        'http://127.0.0.1:3000/api/reports.xlsx',
        { maxRedirects: 0 }
    );

    const headers = response.headers();

    console.log('Mã phản hồi:', response.status());
    console.log('Loại dữ liệu:', headers['content-type']);

    // Kiểm tra hệ thống từ chối quyền truy cập
    expect(response.status()).toBe(403);

    // Kiểm tra hệ thống không trả tệp Excel
    expect(headers['content-type'] ?? '')
        .not.toMatch(/spreadsheetml|ms-excel|octet-stream/i);

    expect(headers['content-disposition'] ?? '')
        .not.toMatch(/attachment|\.xlsx/i);

    await response.dispose();

    await page.evaluate(() => window.scrollTo(0, 0));
});
// P01 - Bỏ trống trường bắt buộc khi nộp hồ sơ
test('P01 - Bỏ trống trường bắt buộc khi nộp hồ sơ',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập gia sư C
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb.giasuc2026@example.com');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.GSC_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở hồ sơ gia sư
    await page.getByRole('button', {
        name: 'Hồ sơ gia sư', exact: true
    }).click();

    // Xác định các trường nhập liệu
    const monDay = page.getByLabel('Môn có thể dạy');
    const trinhDo = page.getByLabel('Trình độ');
    const kinhNghiem = page.getByLabel('Kinh nghiệm');
    const minhChung = page.getByLabel('Mô tả minh chứng');
    const anh = page.locator('input[type="file"]');

    // Bỏ trống trường bắt buộc
    await monDay.fill('');

    // Nhập dữ liệu hợp lệ cho các trường còn lại
    await trinhDo.fill('Sinh viên năm 3');

    await kinhNghiem.fill(
        'Có 2 năm kinh nghiệm dạy Toán THCS.'
    );

    await minhChung.fill(
        'Minh chứng kiểm thử P01 - NTB.'
    );

    await anh.setInputFiles('minh-chung/TC01.png');

    // Gửi hồ sơ xét duyệt
    await page.getByRole('button', {
        name: 'Gửi hồ sơ xét duyệt', exact: true
    }).click();

    // Kiểm tra thông báo tiếng Việt chỉ rõ môn dạy
    // và hướng dẫn bổ sung thông tin
    const thongBao = page.getByText(
        /(?:vui lòng|hãy|cần|nhập|bổ sung).*môn|môn.*(?:không được bỏ trống|bắt buộc|cần nhập|phải nhập)/i
    );

    await expect.soft(thongBao).toBeVisible();

    // Kiểm tra trường bỏ trống
    await expect(monDay).toHaveValue('');

    // Kiểm tra không mất dữ liệu hợp lệ
    await expect(trinhDo).toHaveValue('Sinh viên năm 3');

    await expect(kinhNghiem).toHaveValue(
        'Có 2 năm kinh nghiệm dạy Toán THCS.'
    );

    await expect(minhChung).toHaveValue(
        'Minh chứng kiểm thử P01 - NTB.'
    );

    // Kiểm tra ảnh minh chứng vẫn được giữ
    await expect(anh).toHaveValue(/TC01\.png$/);

    await page.evaluate(() => window.scrollTo(0, 0));
});
// P02 - Đối chiếu phí TC17 với phép tính độc lập
test('P02 - Đối chiếu phí TC17 với phép tính độc lập',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách giao lớp
    await page.getByRole('button', {
        name: 'Giao lớp và đối soát', exact: true
    }).click();

    // Tìm đúng lớp đã kiểm thử ở TC17
    const lop = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lop).toHaveCount(1);
    await expect(lop).toContainText('Nguyễn Thanh Bình');

    // Ghi nhận phản hồi chi tiết lần giao từ server
    const phanHoi = page.waitForResponse(
        async response => {

            if (!response.ok() ||
                response.request().method() !== 'GET' ||
                !response.url().includes('/api/')) {
                return false;
            }

            const data = await response.json()
                .catch(() => null);

            return data?.assignment?.requestCode
                === 'GS-98D29BBD';
        },
        { timeout: 15000 }
    );

    await lop.getByText('Mở lần giao').click();

    const response = await phanHoi;
    const data = await response.json();

    // Dữ liệu kiểm thử từ TC17
    const luongThang = 2400000;
    const tyLePhi = 20;

    // Tính phí độc lập
    const phiTinhTay = luongThang * tyLePhi / 100;

    // Lấy phí từ dữ liệu server
    const phiServer = data.assignment.feeAmount;

    // Lấy phí hiển thị trên giao diện
    const oPhi = page.getByText('Phí phải nộp', {
        exact: true
    }).locator('..').locator('dd');

    await expect(oPhi).toBeVisible();

    const noiDungPhi = await oPhi.innerText();

    const phiGiaoDien = Number(
        noiDungPhi.replace(/[^\d]/g, '')
    );

    // Tính chênh lệch
    const chenhlechUI = phiGiaoDien - phiTinhTay;
    const chenhlechServer = phiServer - phiTinhTay;

    // In kết quả đối chiếu
    console.log('Mã lớp: GS-98D29BBD');
    console.log('Lương tháng:', luongThang);
    console.log('Tỷ lệ phí:', tyLePhi + '%');
    console.log('Phí tính độc lập:', phiTinhTay);
    console.log('Phí trên giao diện:', phiGiaoDien);
    console.log('Phí từ server:', phiServer);
    console.log('Chênh lệch giao diện:', chenhlechUI);
    console.log('Chênh lệch server:', chenhlechServer);

    // Đối chiếu dữ liệu đầu vào
    expect(data.assignment.salary).toBe(luongThang);
    expect(data.assignment.feeRate).toBe(tyLePhi);

    // Đối chiếu kết quả
    expect.soft(phiGiaoDien).toBe(phiTinhTay);
    expect.soft(phiServer).toBe(phiTinhTay);

    await page.evaluate(() => window.scrollTo(0, 0));
});
// P04 - Kiểm tra tính nhất quán dữ liệu giao lớp
test('P04 - Đối chiếu dữ liệu giao lớp hiện có',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByRole('button', {
        name: 'Giao lớp và đối soát', exact: true
    }).click();

    const danhSach = [
        'GS-37432753',
        'GS-517C7E44',
        'GS-98D29BBD'
    ];

    for (const maDon of danhSach) {

        const lanGiao = page.getByRole('row')
            .filter({ hasText: maDon })
            .filter({
                hasText: /Chưa thanh toán|Đã thanh toán|Chờ xác nhận/
            });

        await expect.soft(
            lanGiao,
            `Kiểm tra số lần giao hiện hành của ${maDon}`
        ).toHaveCount(1);

        console.log('Mã đơn:', maDon);
        console.log('Số lần giao hiện hành:',
            await lanGiao.count());
    }

    await page.evaluate(() => window.scrollTo(0, 0));
});
// P05 - Kiểm tra thời gian phản hồi
test('P05 - Đo thời gian đăng nhập, tìm kiếm và xem chi tiết',
    async ({ page }) => {

    test.setTimeout(60000);

    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    // 1. Đo thời gian đăng nhập
    const startLogin = performance.now();

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await expect(
        page.getByRole('button', {
            name: 'Đơn tìm gia sư', exact: true
        })
    ).toBeVisible({ timeout: 15000 });

    const loginTime = performance.now() - startLogin;

    // Mở danh sách đơn
    await page.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    const don = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    const donKhac = page.getByRole('row')
        .filter({ hasText: 'GS-37432753' });

    await expect(don).toBeVisible();
    await expect(donKhac).toBeVisible();

    // 2. Đo thời gian tìm kiếm
    await page.getByPlaceholder('Tất cả khu vực')
        .fill('Quận 8');

    const startSearch = performance.now();

    await page.getByRole('button', {
        name: 'Lọc', exact: true
    }).click();

    await expect(donKhac).toHaveCount(0, {
        timeout: 15000
    });

    await expect(don).toBeVisible({
        timeout: 15000
    });

    const searchTime = performance.now() - startSearch;

    // 3. Đo thời gian xem chi tiết
    const startDetail = performance.now();

    await don.getByText('Chi tiết').click();

    await expect(
        page.getByText('Quay lại đơn tìm gia sư', {
            exact: true
        })
    ).toBeVisible({ timeout: 15000 });

    await expect(
        page.getByText('GS-98D29BBD', {
            exact: true
        })
    ).toBeVisible({ timeout: 15000 });

    const detailTime = performance.now() - startDetail;

    // In kết quả đo
    console.log('========== KẾT QUẢ P05 ==========');
    console.log('Tải kiểm thử: 1 người dùng');
    console.log('Ngưỡng cho phép: 3000 ms');
    console.log('Đăng nhập:', loginTime.toFixed(2), 'ms');
    console.log('Tìm kiếm:', searchTime.toFixed(2), 'ms');
    console.log('Xem chi tiết:', detailTime.toFixed(2), 'ms');
    console.log('=================================');

    // Đối chiếu ngưỡng thời gian
    expect.soft(loginTime).toBeLessThanOrEqual(3000);
    expect.soft(searchTime).toBeLessThanOrEqual(3000);
    expect.soft(detailTime).toBeLessThanOrEqual(3000);

    await page.evaluate(() => window.scrollTo(0, 0));
});
// P06 - Kiểm tra dữ liệu sau khi khởi động lại ứng dụng
test('P06 - Kiểm tra dữ liệu sau khi khởi động lại',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    const don = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    // Kiểm tra đơn vẫn tồn tại
    await expect(don).toHaveCount(1);

    // Đối chiếu dữ liệu đã lưu trước khi khởi động lại
    await expect(don).toContainText('Toán');
    await expect(don).toContainText('Lớp 8');
    await expect(don).toContainText('Quận 8');
    await expect(don).toContainText('2.400.000');
    await expect(don).toContainText('Chờ thanh toán');

    console.log('Mã đơn: GS-98D29BBD');
    console.log('Môn học: Toán');
    console.log('Khối lớp: 8');
    console.log('Khu vực: Quận 8');
    console.log('Lương tháng: 2.400.000 đồng');
    console.log('Dữ liệu đối chiếu vẫn được duy trì.');

    await page.evaluate(() => window.scrollTo(0, 0));
});
// P08 - Kiểm tra hồi quy chức năng tính phí hiện tại
test('P08 - Kiểm tra hồi quy chức năng tính phí',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByRole('button', {
        name: 'Giao lớp và đối soát', exact: true
    }).click();

    const lop = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lop).toHaveCount(1);

    await lop.getByText('Mở lần giao').click();

    // Đọc dữ liệu thực tế trên giao diện
    const layGiaTri = async (nhan: string) => {
        const noiDung = await page.getByText(nhan, {
            exact: true
        }).locator('..').locator('dd').innerText();

        return Number(noiDung.replace(/[^\d]/g, ''));
    };

    const luong = await layGiaTri('Lương đã chốt');
    const tyLe = await layGiaTri('Tỷ lệ phí');
    const phi = await layGiaTri('Phí phải nộp');

    const phiDuKien = Math.round(luong * tyLe / 100);

    console.log('Lương đã chốt:', luong);
    console.log('Tỷ lệ phí hiện tại:', tyLe + '%');
    console.log('Phí dự kiến:', phiDuKien);
    console.log('Phí thực tế:', phi);
    console.log('Chênh lệch:', phi - phiDuKien);

    await expect(page.getByText(/GS-98D29BBD/))
        .toBeVisible();

    expect(luong).toBe(2400000);
    expect(tyLe).toBe(20);
    expect(phi).toBe(phiDuKien);

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC20 - Kiểm tra phân quyền hiển thị lớp được giao
test('TC20 - Kiểm tra phân quyền hiển thị lớp được giao',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Đăng nhập gia sư
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('ntb1797431912202@example.com');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.GS_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Mở danh sách lớp được giao
    await page.getByRole('button', {
        name: 'Lớp được giao', exact: true
    }).click();

    // Kiểm tra danh sách đã tải thành công
    await expect(
        page.getByText('Danh sách lần giao', {
            exact: true
        })
    ).toBeVisible();

    // Kiểm tra lớp của gia sư hiện tại
    const lopCuaToi = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(lopCuaToi).toBeVisible();

    await expect(lopCuaToi)
        .toContainText('Nguyễn Thanh Bình');

    // Kiểm tra lớp đã giao cho gia sư khác
    const lopKhac = page.getByRole('row')
        .filter({ hasText: 'GS-517C7E44' });

    await expect(lopKhac).toHaveCount(0);

    console.log('Gia sư: Nguyễn Thanh Bình');
    console.log('Lớp được giao: GS-98D29BBD');
    console.log('Lớp gia sư khác: GS-517C7E44');
    console.log('Không hiển thị lớp của gia sư khác.');

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC21 - Tiếp nhận phản ánh hủy lớp của gia sư
test('TC21 - Tiếp nhận phản ánh hủy lớp của gia sư',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Bước 1: Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Bước 2: Mở đơn tìm gia sư
    await page.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    const don = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(don).toHaveCount(1);

    await don.getByText('Chi tiết').click();

    // Bước 3: Mở lịch sử của đơn
    await page.getByRole('tab', {
        name: 'Lịch sử'
    }).click();

    await expect(
        page.getByText('Sự cố và xử lý', {
            exact: true
        })
    ).toBeVisible();

    // Bước 4: Tiếp nhận phản ánh của gia sư
    const noiDung =
        'TC21 - Gia sư Nguyễn Thanh Bình phản ánh ' +
        'phụ huynh hủy lớp GS-98D29BBD. ' +
        'Lý do: Phụ huynh không còn nhu cầu học.';

    const suCo = page.locator('.entry strong')
        .filter({ hasText: noiDung });

    // Tránh ghi nhận trùng khi chạy lại
    await expect(suCo).toHaveCount(0);

    await page.getByText(
        'Ghi nhận sự cố hoặc kết quả',
        { exact: true }
    ).click();

    await page.getByLabel('Loại ghi nhận')
        .selectOption('reported');

    await page.getByLabel('Nội dung', {
        exact: true
    }).fill(noiDung);

    // Bước 5: Lưu sự cố
    await page.getByRole('button', {
        name: 'Lưu diễn biến', exact: true
    }).click();

    // Bước 6: Kiểm tra sự cố được ghi nhận
    await expect(suCo).toBeVisible();

    // Bước 7: Mở lại đúng đơn để kiểm tra tra cứu
    await page.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    await don.getByText('Chi tiết').click();

    await page.getByRole('tab', {
        name: 'Lịch sử'
    }).click();

    await expect(suCo).toHaveCount(1);
    await expect(suCo).toBeVisible();

    await suCo.scrollIntoViewIfNeeded();
});
// TC23 - CLB ghi nhận kết quả xử lý sự cố đã xác minh
test('TC23 - CLB ghi nhận kết quả xử lý sự cố đã xác minh',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Bước 1: Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Bước 2: Mở đơn tìm gia sư
    await page.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    const don = page.getByRole('row')
        .filter({ hasText: 'GS-98D29BBD' });

    await expect(don).toHaveCount(1);

    await don.getByText('Chi tiết').click();

    // Bước 3: Mở lịch sử sự cố
    await page.getByRole('tab', {
        name: 'Lịch sử'
    }).click();

    await expect(
        page.getByText('Sự cố và xử lý', {
            exact: true
        })
    ).toBeVisible();

    // Kiểm tra sự cố đã tiếp nhận tại TC21
    await expect(
        page.locator('.entry strong')
            .filter({ hasText: 'TC21 - Gia sư Nguyễn Thanh Bình' })
    ).toBeVisible();

    // Bước 4: Ghi nhận kết quả xử lý
    await page.getByText(
        'Ghi nhận sự cố hoặc kết quả',
        { exact: true }
    ).click();

    await page.getByLabel('Loại ghi nhận')
        .selectOption('resolved');

    const ketQua =
        'TC23 - CLB đã xác minh phụ huynh hủy lớp ' +
        'GS-98D29BBD do không còn nhu cầu học.';

    await page.getByLabel('Nội dung', {
        exact: true
    }).fill(ketQua);

    // Bước 5: Lưu kết quả xử lý
    await page.getByRole('button', {
        name: 'Lưu diễn biến', exact: true
    }).click();

    // Bước 6: Kiểm tra kết quả được ghi nhận
    const ketQuaXuLy = page.locator('.entry strong')
        .filter({ hasText: ketQua });

    await expect(ketQuaXuLy).toBeVisible();

    // Bước 7: Mở lại đơn kiểm tra dữ liệu đã lưu
    await page.getByRole('button', {
        name: 'Đơn tìm gia sư', exact: true
    }).click();

    await don.getByText('Chi tiết').click();

    await page.getByRole('tab', {
        name: 'Lịch sử'
    }).click();

    await expect(ketQuaXuLy).toBeVisible();

    await ketQuaXuLy.scrollIntoViewIfNeeded();
});
// TC24 - Thành viên CLB xem thống kê tháng 11
test('TC24 - Thành viên CLB xem thống kê tháng 11',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Bước 1: Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Bước 2: Mở báo cáo thống kê
    await page.getByRole('button', {
        name: 'Báo cáo thống kê', exact: true
    }).click();

    // Bước 3: Chọn kỳ thống kê tháng 11
    await page.getByLabel('Từ ngày')
        .fill('2026-11-01');

    await page.getByLabel('Đến ngày')
        .fill('2026-11-30');

    await page.getByRole('button', {
        name: 'Áp dụng', exact: true
    }).click();

    // Bước 4: Kiểm tra tổng thực thu
    const thucThu = page.getByText('Thực thu', {
        exact: true
    }).locator('..');

    await expect(thucThu).toContainText('700.000');

    await page.evaluate(() => window.scrollTo(0, 0));
});
// TC25 - Xuất Excel từ kết quả TC24 rồi mở tệp
test('TC25 - Xuất Excel từ kết quả TC24 rồi mở tệp',
    async ({ page }) => {

    await page.goto('http://127.0.0.1:3000');

    // Bước 1: Đăng nhập quản lý CLB
    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    await page.getByLabel(
        'Tên đăng nhập, email hoặc số điện thoại'
    ).fill('admin');

    await page.getByLabel('Mật khẩu')
        .fill(process.env.ADMIN_PASSWORD!);

    await page.getByRole('button', {
        name: 'Đăng nhập', exact: true
    }).click();

    // Bước 2: Mở báo cáo thống kê
    await page.getByRole('button', {
        name: 'Báo cáo thống kê', exact: true
    }).click();

    // Bước 3: Chọn kỳ thống kê TC24
    await page.getByLabel('Từ ngày')
        .fill('2026-11-01');

    await page.getByLabel('Đến ngày')
        .fill('2026-11-30');

    await page.getByRole('button', {
        name: 'Áp dụng', exact: true
    }).click();

    // Bước 4: Kiểm tra đúng kỳ xuất Excel
    const xuatExcel = page.getByRole('link', {
        name: 'Xuất Excel', exact: true
    });

    await expect(xuatExcel).toHaveAttribute(
        'href', /from=2026-11-01.*to=2026-11-30/
    );

    // Bước 5: Xuất Excel
    const downloadPromise = page.waitForEvent('download');

    await xuatExcel.click();

    const download = await downloadPromise;

    // Bước 6: Kiểm tra tải tệp thành công
    expect(await download.failure()).toBeNull();

    expect(download.suggestedFilename())
        .toMatch(/\.xlsx$/i);

    // Lưu tệp minh chứng
    await download.saveAs('minh-chung/TC25.xlsx');

    console.log('Đã xuất tệp TC25.xlsx');

    await page.evaluate(() => window.scrollTo(0, 0));
});