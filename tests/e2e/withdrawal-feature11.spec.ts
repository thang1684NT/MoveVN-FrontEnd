import { test, expect, type Page } from '@playwright/test';

// UI verification only: every API request is intercepted; no live payout is made.
async function setup(page: Page, options: { admin?: boolean; balance?: number; bank?: boolean; status?: string; ref?: string } = {}) {
  const role = options.admin ? 'Admin' : 'Owner';
  await page.addInitScript((role) => {
    localStorage.setItem('movevn_active_role', role);
    localStorage.setItem('movevn_auth_session', JSON.stringify({
      token: { accessToken: 'withdrawal-ui-test-only', refreshToken: '', accessTokenJti: 'test', accessTokenExpiresAt: '2099-01-01T00:00:00Z' },
      user: { userId: 1, fullName: 'Withdrawal Test Owner', email: 'test@example.invalid', roles: [role], status: 'Active', isEmailVerified: true },
    }));
  }, role);
  const bank = { bankName: 'MB Bank', bankAccountNumber: options.bank === false ? '' : '123456789', bankAccountHolderName: 'Withdrawal Test Owner', bankBin: '970422' };
  const state = {
    balance: options.balance ?? 300000,
    requests: options.status ? [{ id: 10, userId: 1, userFullName: 'Withdrawal Test Owner', userEmail: 'test@example.invalid', amount: 100000, ...bank, status: options.status, externalTransactionRef: options.ref ?? null, processNote: '', createdAt: '2026-10-06T01:00:00Z' }] : [] as any[],
    calls: [] as { path: string; body: any }[],
  };
  await page.route('**/api/**', async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname.toLowerCase();
    let data: any = { items: [], totalCount: 0, unreadCount: 0 };
    let status = 200;
    let message = '';
    if (req.method() !== 'GET' && path.startsWith('/api/withdrawals')) {
      const body = req.postData() ? req.postDataJSON() : null;
      state.calls.push({ path, body });
      const w = state.requests[0];
      if (path === '/api/withdrawals') {
        if (w) { status = 400; message = `Bạn đang có yêu cầu rút tiền chưa xử lý: #10 (${w.status}). Vui lòng chờ hoàn tất hoặc hủy trước khi tạo yêu cầu mới.`; }
        else { state.balance -= body.amount; data = { id: 10, amount: body.amount, ...bank, userId: 1, status: 'Pending', createdAt: '2026-10-06T01:00:00Z' }; state.requests.push(data); }
      } else if (path.endsWith('/cancel')) {
        if (w.status !== 'Pending' && (w.status !== 'Approved' || w.externalTransactionRef)) { status = 400; message = 'Không thể hủy yêu cầu đã được xử lý chuyển tiền.'; }
        else { state.balance += w.amount; w.status = 'Rejected'; w.processNote = 'Chủ yêu cầu tự hủy'; data = w; }
      } else if (path.endsWith('/approve')) {
        w.status = 'Approved'; w.processNote = `PayOS auto-payout: ID=po_123, State=SUCCEEDED. ${body.note}`; w.externalTransactionRef = 'po_123'; data = w;
      } else if (path.endsWith('/reject')) {
        if (w.externalTransactionRef) { status = 400; message = 'Không thể từ chối yêu cầu đã được xử lý chuyển tiền.'; }
        else { w.status = 'Rejected'; w.processNote = body.reason; state.balance += w.amount; data = w; }
      }
    } else if (path === '/api/wallets/my-wallet') data = { id: 7, userId: 1, balance: state.balance, totalSpent: 100000, totalDeposited: 300000, currency: 'VND' };
    else if (path.endsWith('/bank-account')) data = bank;
    else if (path === '/api/withdrawals/my' || path === '/api/withdrawals/all') data = { items: state.requests, totalCount: state.requests.length, page: 1, pageSize: 20 };
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ status: status === 200, data, message, errors: message ? [message] : [] }) });
  });
  await page.route('https://img.vietqr.io/**', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="white"/></svg>' }));
  await page.goto(options.admin ? '/admin/withdrawals' : '/account/wallet?tab=withdrawals');
  const readyAction = options.admin ? (options.status === 'Approved' ? 'Từ chối' : 'Duyệt') : 'Rút tiền';
  await expect(page.getByRole('button', { name: readyAction, exact: true }).first()).toBeVisible();
  return state;
}

const amount = (page: Page) => page.getByPlaceholder('Số tiền cần rút, tối thiểu 5.000đ');
const submit = (page: Page) => page.getByRole('button', { name: 'Gửi yêu cầu rút tiền', exact: true });
const modal = (page: Page, title: string) => page.locator('div.fixed').filter({ has: page.getByRole('heading', { name: title, exact: true }) }).last();
async function open(page: Page) { await page.getByRole('button', { name: 'Rút tiền', exact: true }).click(); }

test('01 withdrawal form fields', async ({ page }) => {
  await setup(page); await open(page);
  await expect(page.getByRole('heading', { name: 'Yêu cầu rút tiền', exact: true })).toBeVisible();
  await expect(amount(page)).toBeVisible(); await expect(submit(page)).toBeVisible();
  const m = modal(page, 'Yêu cầu rút tiền');
  for (const text of ['MB Bank', '123456789', 'Withdrawal Test Owner', 'Số dư khả dụng:']) await expect(m.getByText(text, { exact: true })).toBeVisible();
  await expect(m.getByRole('button')).toHaveCount(7);
});
test('02 successful creation, toast and refreshed wallet/history', async ({ page }) => {
  const s = await setup(page); await open(page); await amount(page).fill('100000'); await submit(page).click();
  await expect(page.getByText('Yêu cầu rút tiền đã được gửi. Vui lòng chờ nhân viên duyệt.', { exact: true })).toBeVisible();
  await expect(amount(page)).toHaveCount(0); await expect(page.getByText('Chờ xử lý', { exact: true })).toBeVisible();
  expect(s.calls[0].body).toEqual({ amount: 100000 }); expect(s.balance).toBe(200000); expect(s.requests[0].bankAccountNumber).toBe('123456789');
});
test('03 minimum and exact wallet balance', async ({ page }) => {
  const s = await setup(page, { balance: 5000 }); await open(page); await amount(page).fill('5000'); await expect(submit(page)).toBeEnabled(); await submit(page).click();
  await expect(amount(page)).toHaveCount(0); expect(s.balance).toBe(0); expect(s.requests[0].amount).toBe(5000);
});
test('04 below minimum blocks submit', async ({ page }) => {
  const s = await setup(page); await open(page); await amount(page).fill('4999');
  await expect(page.getByText('Số tiền rút tối thiểu là 5.000đ', { exact: true })).toBeVisible(); await expect(submit(page)).toBeDisabled(); expect(s.calls).toHaveLength(0);
});
test('05 empty and cleared amount block submit', async ({ page }) => {
  const s = await setup(page); await open(page);
  await expect(page.getByText('Vui lòng nhập số tiền cần rút (tối thiểu 5.000đ)', { exact: true })).toBeVisible(); await expect(submit(page)).toBeDisabled();
  await amount(page).fill('100000'); await amount(page).fill(''); await expect(submit(page)).toBeDisabled(); expect(s.calls).toHaveLength(0);
});
test('06 insufficient balance warning', async ({ page }) => {
  const s = await setup(page, { balance: 50000 }); await open(page); await amount(page).fill('100000');
  await expect(page.getByText(/Số dư không đủ. Còn thiếu/)).toContainText('50.000'); await expect(submit(page)).toBeDisabled(); expect(s.calls).toHaveLength(0); expect(s.balance).toBe(50000);
});
test('07 quick amount buttons', async ({ page }) => {
  const s = await setup(page, { balance: 100000 }); await open(page); const buttons = modal(page, 'Yêu cầu rút tiền').locator('div.grid button');
  await expect(buttons).toHaveCount(5); await buttons.nth(1).click(); await expect(amount(page)).toHaveValue('50000'); await expect(submit(page)).toBeEnabled();
  await expect(buttons.nth(3)).toBeDisabled(); await expect(buttons.nth(4)).toBeDisabled(); expect(s.calls).toHaveLength(0);
});
test('08 unlinked bank disables withdrawal', async ({ page }) => {
  const s = await setup(page, { bank: false }); const b = page.getByRole('button', { name: 'Rút tiền', exact: true }); await expect(b).toBeDisabled();
  await b.hover({ force: true }); await expect(page.getByText('Bạn cần liên kết tài khoản ngân hàng trước khi rút tiền', { exact: true })).toBeVisible(); expect(s.calls).toHaveLength(0);
});
test('09 close without creation', async ({ page }) => {
  const s = await setup(page); await open(page); await amount(page).fill('100000'); await modal(page, 'Yêu cầu rút tiền').locator('button').first().click();
  await expect(amount(page)).toHaveCount(0); expect(s.calls).toHaveLength(0); expect(s.balance).toBe(300000); expect(s.requests).toHaveLength(0);
});
test('10 all active request errors', async ({ page }) => {
  for (const status of ['Pending', 'Approved', 'NeedsManualReview']) {
    await page.unroute('**/api/**'); const s = await setup(page, { status }); await open(page); await amount(page).fill('50000'); await submit(page).click();
    await expect(page.getByText(/Bạn đang có yêu cầu rút tiền chưa xử lý: #10/)).toContainText(status); expect(s.requests).toHaveLength(1); expect(s.balance).toBe(300000);
  }
});
test('11 cancellation confirm text, before accepting', async ({ page }) => {
  const s = await setup(page, { status: 'Pending' }); let message = '';
  page.once('dialog', async d => { message = d.message(); expect(s.calls).toHaveLength(0); await d.dismiss(); });
  await page.getByRole('button', { name: 'Hủy', exact: true }).click(); expect(message).toBe('Bạn có chắc muốn hủy yêu cầu rút tiền này?'); expect(s.calls).toHaveLength(0);
});
test('12 cancel Pending refreshes status and wallet', async ({ page }) => {
  const s = await setup(page, { status: 'Pending', balance: 200000 }); page.once('dialog', d => d.accept()); await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(page.getByText('Đã hủy yêu cầu rút tiền.', { exact: true })).toBeVisible(); await expect(page.getByText('Đã từ chối', { exact: true })).toBeVisible();
  expect(s.balance).toBe(300000); expect(s.requests[0].processNote).toBe('Chủ yêu cầu tự hủy');
});
test('13 dismiss cancellation sends no API request', async ({ page }) => {
  const s = await setup(page, { status: 'Pending' }); page.once('dialog', d => d.dismiss()); await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  expect(s.calls).toHaveLength(0); expect(s.balance).toBe(300000); await expect(page.getByText('Chờ xử lý', { exact: true })).toBeVisible();
});
test('14 cancel Approved without reference', async ({ page }) => {
  const s = await setup(page, { status: 'Approved', balance: 200000 }); page.once('dialog', d => d.accept()); await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(page.getByText('Đã hủy yêu cầu rút tiền.', { exact: true })).toBeVisible(); expect(s.requests[0].status).toBe('Rejected'); expect(s.balance).toBe(300000);
});
test('15 Approved payout blocks cancellation with error toast', async ({ page }) => {
  const s = await setup(page, { status: 'Approved', ref: 'po_123' }); page.once('dialog', d => d.accept()); await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(page.getByText('Không thể hủy yêu cầu đã được xử lý chuyển tiền.', { exact: true })).toBeVisible(); expect(s.requests[0].status).toBe('Approved'); expect(s.balance).toBe(300000);
});
test('16 processed status hides cancellation', async ({ page }) => {
  for (const status of ['Completed', 'Rejected', 'NeedsManualReview']) {
    await page.unroute('**/api/**'); await setup(page, { status }); await expect(page.getByRole('button', { name: 'Hủy', exact: true })).toHaveCount(0);
  }
});
test('20 stale Pending request cancellation is rejected', async ({ page }) => {
  const s = await setup(page, { status: 'Pending' }); s.requests[0].status = 'Completed'; page.once('dialog', d => d.accept()); await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(page.getByText('Không thể hủy yêu cầu đã được xử lý chuyển tiền.', { exact: true })).toBeVisible(); expect(s.requests[0].status).toBe('Completed'); expect(s.balance).toBe(300000);
});
async function adminDialog(page: Page, action: string, status = 'Pending', ref?: string) {
  const s = await setup(page, { admin: true, status, ref }); await page.getByRole('button', { name: action, exact: true }).click(); return s;
}
test('21 approval dialog fields and QR', async ({ page }) => {
  await adminDialog(page, 'Duyệt'); const m = modal(page, 'Duyệt yêu cầu rút tiền'); await expect(m).toBeVisible();
  for (const text of ['#10', 'Withdrawal Test Owner', 'MB Bank', '123456789', '970422', 'Ghi chú xử lý (Tùy chọn)']) await expect(m.getByText(text, { exact: true })).toBeVisible();
  await expect(m.getByRole('img', { name: 'QR chuyển khoản #10' })).toBeVisible(); await expect(m.getByRole('button', { name: 'Xác nhận', exact: true })).toBeVisible();
});
test('22 approve submits note and refreshes list', async ({ page }) => {
  const s = await adminDialog(page, 'Duyệt'); await page.getByPlaceholder('Nhập ghi chú lưu lại hệ thống...').fill('Verified bank details'); await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByText('Đã duyệt yêu cầu #10', { exact: true })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Duyệt yêu cầu rút tiền', exact: true })).toHaveCount(0);
  expect(s.calls[0].body).toEqual({ note: 'Verified bank details' }); expect(s.requests[0].status).toBe('Approved'); expect(s.balance).toBe(300000);
});
test('23 optional approval note may be empty', async ({ page }) => {
  const s = await adminDialog(page, 'Duyệt'); await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByText('Đã duyệt yêu cầu #10', { exact: true })).toBeVisible(); expect(s.calls[0].body).toEqual({ note: '' });
});
test('24 close approval without submitting', async ({ page }) => {
  const s = await adminDialog(page, 'Duyệt'); await page.getByPlaceholder('Nhập ghi chú lưu lại hệ thống...').fill('Unsaved note'); await modal(page, 'Duyệt yêu cầu rút tiền').locator('button').first().click();
  await expect(page.getByRole('heading', { name: 'Duyệt yêu cầu rút tiền', exact: true })).toHaveCount(0); expect(s.calls).toHaveLength(0); expect(s.requests[0].status).toBe('Pending');
});
test('25 rejection dialog required fields', async ({ page }) => {
  await adminDialog(page, 'Từ chối'); const m = modal(page, 'Từ chối yêu cầu rút tiền'); await expect(m).toBeVisible();
  for (const text of ['#10', 'Withdrawal Test Owner', 'MB Bank', '123456789', 'Lý do từ chối *']) await expect(m.getByText(text, { exact: true })).toBeVisible();
  await expect(page.getByPlaceholder('Nhập lý do từ chối chi tiết...')).toBeVisible(); await expect(m.getByRole('button', { name: 'Xác nhận', exact: true })).toBeVisible();
});
test('26 reject submits reason and refreshes list', async ({ page }) => {
  const s = await adminDialog(page, 'Từ chối'); await page.getByPlaceholder('Nhập lý do từ chối chi tiết...').fill('Bank information requires correction'); await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByText('Đã từ chối yêu cầu #10', { exact: true })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Từ chối yêu cầu rút tiền', exact: true })).toHaveCount(0);
  expect(s.calls[0].body).toEqual({ reason: 'Bank information requires correction' }); expect(s.requests[0].status).toBe('Rejected');
});
test('27 empty and whitespace rejection reason', async ({ page }) => {
  const s = await adminDialog(page, 'Từ chối');
  for (const value of ['', '   ']) {
    await page.getByPlaceholder('Nhập lý do từ chối chi tiết...').fill(value); await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
    await expect(page.getByText('Vui lòng nhập lý do từ chối.', { exact: true }).first()).toBeVisible(); expect(s.calls).toHaveLength(0);
  }
});
test('28 reject Approved without payout', async ({ page }) => {
  const s = await adminDialog(page, 'Từ chối', 'Approved'); await page.getByPlaceholder('Nhập lý do từ chối chi tiết...').fill('Cancelled before transfer'); await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByText('Đã từ chối yêu cầu #10', { exact: true })).toBeVisible(); expect(s.requests[0].status).toBe('Rejected'); expect(s.balance).toBe(400000);
});
test('29 reject Approved with payout shows error', async ({ page }) => {
  const s = await adminDialog(page, 'Từ chối', 'Approved', 'po_123'); await page.getByPlaceholder('Nhập lý do từ chối chi tiết...').fill('Test refusal'); await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByText('Không thể từ chối yêu cầu đã được xử lý chuyển tiền.', { exact: true })).toBeVisible(); expect(s.requests[0].status).toBe('Approved'); expect(s.balance).toBe(300000);
});
