import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createMemoryDatabase } from '../server/database.ts';
import { seedDemo, demoPassword } from '../server/seed.ts';
import { createApp } from '../server/app.ts';
import { mapping } from '../server/mongo.ts';

test('Bộ lọc, lịch, giấy tờ, lịch sử và quyền xem ảnh', async t => {
  const db = createMemoryDatabase();
  const server = createApp(db).listen(0,'127.0.0.1');
  t.after(() => server.close());
  await once(server,'listening');
  const site = 'http://127.0.0.1:' + server.address().port + '/api';
  function client() {
    let cookie = '';
    return async (path, method = 'GET', data, expected = 200) => {
      const response = await fetch(site + path, { method, headers: { cookie, 'Content-Type':'application/json' },
        body: JSON.stringify(data) });
      const body = await response.json();
      assert.equal(response.status, expected, path + ' ' + (body.error ?? response.status));
      cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      return body;
    };
  }
  const staff = client(), tutor = client(), guest = client();
  assert.deepEqual(await guest('/public/class-options'), { subject:[], grade:[], area:[], mode:[] });
  await seedDemo(db);
  await staff('/auth/login','POST',{ login:'clb@example.test',password:demoPassword });
  await tutor('/auth/login','POST',{ login:'linh@example.test',password:demoPassword });
  const order = { parentName:'Demo',parentPhone:'0900000000',subject:'Tiếng Hàn',grade:'lop 12',mode:'online',
    monthlySalary:1000000,weeklySlots:[{days:[3,5],start:'18:00',end:'19:00'}] };
  const draft = await staff('/requests','POST',order,201);
  assert.equal(draft.schedule,'Thứ 3, Thứ 5 · 18:00 – 19:00');
  assert.equal(draft.grade,'Lớp 12');
  assert.equal(mapping('tutoringRequests').encode(draft).KHUNG_GIO_HOC.length,1);
  assert.ok((await guest('/public/class-options')).subject.includes(order.subject));
  assert.ok(!(await guest('/public/requests')).some(row => row._id === draft._id));
  await staff('/requests','POST',{...order,weeklySlots:[...order.weeklySlots,...order.weeklySlots]},400);
  await staff('/requests/'+draft._id,'PUT',{...order,subject:'Môn thử riêng'});
  const options = await guest('/public/class-options');
  assert.ok(options.subject.includes('__other__') && !options.subject.includes('Môn thử riêng'));
  assert.ok(!options.area.includes('Toàn quốc'));
  const old = await tutor('/profile');
  const review = '/profiles/'+old._id+'/review';
  await staff(review,'POST',{decision:'approved',studentVerified:true},400);
  await staff(review,'POST',{decision:'changes',reason:'Bổ sung giấy tờ'});
  const image = {name:'test.png',dataUrl:'data:image/png;base64,'+Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),Buffer.alloc(230000)]).toString('base64')};
  const profile = {studentId:'001',issuedOn:'2025-01-01',issuedBy:'Demo',subjects:'Toán',experience:'Demo',qualifications:'Năm hai'};
  await tutor('/profile','PUT',profile,400);
  const saved = await tutor('/profile','PUT',{...profile,idFront:image,idBack:image,studentCard:image});
  const m = mapping('tutorProfiles');
  assert.ok(m.encode(saved).NGAY_CAP_CCCD instanceof Date);
  assert.equal(m.decode(m.encode(saved)).issuedOn,profile.issuedOn);
  assert.ok(!('idFront' in await tutor('/profile?summary=1')));
  assert.ok(!(await staff('/profiles')).some(p => 'idBack' in p));
  await staff(review,'POST',{decision:'changes',reason:'Ảnh mờ',requestedDocuments:['idBack']});
  await tutor('/profile','PUT',profile,400);
  const updated = await tutor('/profile','PUT',{...profile,idBack:{...image,dataUrl:image.dataUrl.slice(0,-8)}});
  assert.equal(updated.idFront.dataUrl,image.dataUrl);
  await staff(review,'POST',{decision:'approved'},400);
  await staff(review,'POST',{decision:'approved',studentVerified:true});
  assert.equal((await tutor('/profile')).studentVerified,true);
  const row = await db.assignments.findOne({});
  const route = '/requests/'+row.requestId+'/incidents';
  const report = {assignmentId:row._id,reason:'Demo',cause:'Gia sư',flagged:true,action:'resolved'};
  await staff(route,'POST',{...report,action:'reported'},400);
  const root = await staff(route,'POST',{...report,evidence:image},201);
  await staff(route,'POST',{...report,caseId:root._id},201);
  assert.equal((await staff('/profiles')).find(p=>p._id===row.tutorId).warningCount,1);
  const history = await staff('/profiles/'+row.tutorId+'/history');
  assert.ok(history.some(h=>h.events.some(e=>e.hasEvidence && !e.evidence)));
  await tutor('/incidents/'+root._id+'/evidence','GET',undefined,403);
  assert.equal((await staff('/incidents/'+root._id+'/evidence')).name,image.name);
});
