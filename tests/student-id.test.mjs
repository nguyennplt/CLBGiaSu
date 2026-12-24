import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createMemoryDatabase } from '../server/database.ts';
import { seedBase, demoPassword } from '../server/seed.ts';
import { createApp } from '../server/app.ts';
import { ensureAccountIndexes } from '../server/account-indexes.ts';

test('Mỗi MSSV chỉ thuộc một hồ sơ gia sư', async t => {
  const db = createMemoryDatabase();
  await seedBase(db);
  const server = createApp(db).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const site = 'http://127.0.0.1:' + server.address().port + '/api';
  function client() {
    let cookie = '';
    return async (path, method = 'GET', data, expected = 200) => {
      const response = await fetch(site + path, { method, headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const body = await response.json();
      assert.equal(response.status, expected, path + ' ' + (body?.error ?? ''));
      cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      return body;
    };
  }
  const staff = client(), a = client(), b = client();
  await staff('/auth/login', 'POST', { login: 'clb@example.test', password: demoPassword });
  for (const [who, email] of [[a, 'a@example.test'], [b, 'b@example.test']]) {
    await who('/auth/register', 'POST', { name: 'Gia sư thử', email, password: demoPassword }, 201);
    await who('/auth/login', 'POST', { login: email, password: demoPassword });
  }
  const image = { name: 'thu.png', dataUrl: 'data:image/png;base64,' + Buffer.from('89504e470d0a1a0a', 'hex').toString('base64') };
  const form = { studentId: 'SV-001', issuedOn: '2025-01-01', issuedBy: 'Thử', subjects: 'Toán', qualifications: 'Năm hai',
    experience: 'Thử', idFront: image, idBack: image, studentCard: image };
  const text = { ...form, idFront: undefined, idBack: undefined, studentCard: undefined };
  const message = 'MSSV này đã có trong hồ sơ khác. Vui lòng kiểm tra lại hoặc liên hệ CLB.';

  const first = await a('/profile', 'PUT', form);
  // Nộp lần đầu với MSSV của người khác, kể cả khi thừa khoảng trắng.
  assert.equal((await b('/profile', 'PUT', form, 409)).error, message);
  await b('/profile', 'PUT', { ...form, studentId: ' SV-001 ' }, 409);
  assert.equal(await b('/profile'), null);
  // Hồ sơ bị từ chối vẫn giữ MSSV.
  await staff('/profiles/' + first._id + '/review', 'POST', { decision: 'rejected', reason: 'Thử' });
  await b('/profile', 'PUT', form, 409);
  // Nộp lại hồ sơ của chính mình với MSSV cũ.
  await a('/profile', 'PUT', { ...form, experience: 'Đã sửa' });
  // Khi bổ sung, không đổi sang MSSV của người khác.
  const second = await b('/profile', 'PUT', { ...form, studentId: 'SV-002' });
  await staff('/profiles/' + second._id + '/review', 'POST', { decision: 'changes', reason: 'Thử' });
  assert.equal((await b('/profile', 'PUT', text, 409)).error, message);
  assert.equal((await b('/profile')).studentId, 'SV-002');
  // Hai người gửi cùng lúc: chỉ một hồ sơ được lưu.
  const c = client(), d = client();
  for (const [who, email] of [[c, 'c@example.test'], [d, 'd@example.test']]) {
    await who('/auth/register', 'POST', { name: 'Gia sư thử', email, password: demoPassword }, 201);
    await who('/auth/login', 'POST', { login: email, password: demoPassword });
  }
  const results = await Promise.allSettled([c, d].map(who => who('/profile', 'PUT', { ...form, studentId: 'SV-003' })));
  assert.deepEqual(results.map(r => r.status).sort(), ['fulfilled', 'rejected']);
  await assert.rejects(db.tutorProfiles.insertOne({ ...first, _id: 'khac', studentId: 'SV-003' }), { code: 11000 });
});

test('Tạo chỉ mục duy nhất cho MA_SINH_VIEN', async () => {
  const created = [];
  const fake = (existing, fail) => ({ collection: name => ({
    listIndexes: () => ({ toArray: async () => existing[name] ?? [] }),
    createIndex: async (key, options) => { if (fail === name) throw Object.assign(new Error('trùng'), { code: 11000 }); created.push([name, key, options]); },
  }) });
  await ensureAccountIndexes(fake({}));
  assert.deepEqual(created.map(([name, key, o]) => [name, Object.keys(key)[0], o.unique, o.sparse]), [
    ['TAI_KHOAN', 'MA_TAI_KHOAN', true, false], ['TAI_KHOAN', 'THU_DIEN_TU', true, true],
    ['TAI_KHOAN', 'SO_DIEN_THOAI', true, true], ['TAI_KHOAN', 'TEN_DANG_NHAP', true, true],
    ['HO_SO_GIA_SU', 'MA_SINH_VIEN', true, true],
  ]);
  created.length = 0;
  await ensureAccountIndexes(fake({ HO_SO_GIA_SU: [{ key: { MA_SINH_VIEN: 1 }, unique: true, sparse: true }] }));
  assert.ok(!created.some(([name]) => name === 'HO_SO_GIA_SU'));
  await assert.rejects(ensureAccountIndexes(fake({}, 'HO_SO_GIA_SU')), /Dữ liệu trùng tại HO_SO_GIA_SU\.MA_SINH_VIEN/);
});
