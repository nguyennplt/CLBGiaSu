import { CancelFields, IncidentLog, ReportIncident, incidentInput } from '../components/incidents.tsx';
import { ArrowRight, Download, Lock, MapPin, Phone, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { declarationWindowMs, type Assignment, type Incident, type AssignmentSummary, type Declaration, type Parent, type Receipt, type RefundCase, type StatusEntry, type User } from '../domain.ts';
import { ActionDialog } from '../components/action-dialog.tsx';
import { Back, Timeline } from './requests.tsx';
import { Action, api, attachment, Empty, EvidenceImage, Field, Form, Load, number, PageHead, Panel, Pill, showDate, str, useResource, vnd } from '../components/ui.tsx';

interface Details {
  incidents?: Incident[];
  assignment: Omit<Assignment, 'staffId' | 'paymentVersion' | 'receiptRevision'>;
  history: Pick<StatusEntry, '_id' | 'from' | 'to' | 'at' | 'actorName'>[];
  declarations: Declaration[];
  receipts: Receipt[];
  refunds: RefundCase[];
  canDownloadReceipt: boolean;
}
const deadlineFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

export function AssignmentList({ user, open, reviewingOnly, showAll }: { user: User; open: (id: string) => void; reviewingOnly?: boolean; showAll?: () => void }) {
  const state = useResource<AssignmentSummary[]>('/assignments', true);
  const rows = reviewingOnly ? state.data?.filter(item => item.active && item.paymentStatus === 'reviewing') : state.data;
  return <><PageHead title={reviewingOnly ? 'Phí chờ đối soát' : user.role === 'staff' ? 'Giao lớp và đối soát' : 'Lớp được giao'}
    description={user.role === 'staff' ? 'Theo dõi lần giao, tình trạng phí và các lần giao đã hủy.' : 'Xem phí nhận lớp, khai báo chuyển khoản và thông tin bàn giao.'}
    action={reviewingOnly && <button className="button secondary" onClick={showAll}>Xem tất cả lần giao</button>} />
    <Panel title="Danh sách lần giao" action={rows && <span className="count">{rows.length} lần giao</span>}><Load error={state.error} pending={state.data === undefined}>
      {rows?.length ? <div className="table-wrap"><table><thead><tr><th>Lớp</th><th>Gia sư</th><th>Phí đã chốt</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
        <tbody>{rows.map(item => <tr key={item._id}><td><strong>{item.subject} · {item.grade}</strong><small className="code-inline">{item.requestCode}</small></td>
          <td>{item.tutorName}</td><td className="nowrap tabular">{vnd(item.feeAmount)}</td><td><Pill value={item.active ? item.paymentStatus : 'cancelled'} /></td>
          <td><button className="button text" onClick={() => open(item._id)}>Mở lần giao <ArrowRight size={15} aria-hidden="true" /></button></td></tr>)}</tbody></table></div>
        : <Empty>{reviewingOnly ? 'Không có khoản phí đang chờ đối soát.' : 'Chưa có lần giao nào.'}</Empty>}
    </Load></Panel></>;
}

export function AssignmentView({ id, user, back }: { id: string; user: User; back: () => void }) {
  const url = '/assignments/' + id;
  const state = useResource<Details>(url, true);
  const [contact, setContact] = useState<Omit<Parent, '_id'>>();
  useEffect(() => {
    const clear = () => setContact(undefined);
    document.addEventListener('visibilitychange', clear);
    return () => document.removeEventListener('visibilitychange', clear);
  }, []);
  const staff = user.role === 'staff';
  const details = state.data;
  const assignment = details?.assignment;
  const needsLessonEnd = Boolean(assignment && !assignment.active && assignment.lesson && !assignment.lesson.endOn);
  const latest = details?.declarations.find(item => item.status === 'pending');
  const save = (suffix: string, data: object) => api(url + suffix, 'POST', data).then(() => state.refresh());
  return <><Back run={back}>Quay lại</Back><Load error={state.error} pending={!assignment}>
    {assignment && details && <><PageHead title={`${assignment.subject} · ${assignment.grade}`} description={assignment.requestCode + ' · ' + assignment.tutorName}
      action={<Pill value={assignment.active ? assignment.paymentStatus : 'cancelled'} />} />
      <div className="columns"><Panel title="Phí nhận lớp"><dl className="data-grid info-grid">
        <div className="info-tile"><dt>Lương đã chốt</dt><dd className="tabular">{vnd(assignment.salary)}</dd></div>
        <div className="info-tile"><dt>Tỷ lệ phí</dt><dd className="tabular">{assignment.feeRate}%</dd></div>
        <div className="info-tile"><dt>{assignment.active && assignment.paymentStatus !== 'paid' ? 'Phí phải nộp' : 'Phí đã chốt'}</dt><dd className="salary-dd">{vnd(assignment.feeAmount)}</dd></div>
        <div className="info-tile"><dt>Ngày giao</dt><dd>{showDate(assignment.assignedAt)}</dd></div>
        {assignment.active && assignment.paymentStatus !== 'paid' && <div className="info-tile wide">
          <dt>Hạn khai báo</dt><dd>{deadlineFormat.format(new Date(assignment.assignedAt).getTime() + declarationWindowMs)}</dd>
        </div>}</dl>
        {details.canDownloadReceipt && <a className="button secondary" href={'/api' + url + '/receipt'}><Download size={16} aria-hidden="true" /> Tải phiếu xác nhận</a>}
        {assignment.cancellationReason && <p className="notice warn"><strong>Căn cứ hủy</strong><br />{assignment.cancellationReason}</p>}
      </Panel>
      <Panel title={staff ? 'Lịch sử thanh toán' : 'Liên hệ phụ huynh'}>{staff ? <Timeline entries={details.history} /> : <>
        {assignment.active && assignment.paymentStatus === 'paid' ? <div className="contact-box">
          <Action quiet run={async () => { setContact(undefined); setContact(await api(url + '/contact')); }}>Xem liên hệ phụ huynh</Action>
          {contact && <dl className="data-grid info-grid contact-revealed">
            <div className="info-tile"><dt><UserCheck size={15} aria-hidden="true" /> Phụ huynh</dt><dd>{contact.name}</dd></div>
            <div className="info-tile"><dt><Phone size={15} aria-hidden="true" /> Điện thoại</dt><dd className="tabular">{contact.phone}</dd></div>
            <div className="info-tile wide"><dt><MapPin size={15} aria-hidden="true" /> Địa chỉ</dt><dd>{contact.address || '—'}</dd></div>
          </dl>}
        </div> : <div className="privacy-callout">
          <Lock size={18} aria-hidden="true" />
          <p className="muted">{assignment.active ? 'Liên hệ sẽ mở sau khi CLB đối soát và xác nhận đã nhận đủ phí.' : 'Quyền xem liên hệ đã thu hồi khi hủy lần giao.'}</p>
        </div>}
        {details.history.length > 0 && <details><summary>Lịch sử thanh toán</summary><Timeline entries={details.history} /></details>}
      </>}</Panel></div>
      {!staff && assignment.active && assignment.paymentStatus === 'unpaid' && <Panel title="Khai báo chuyển khoản">
        <p className="muted">Ghi lại thông tin sau khi bạn đã chuyển khoản qua kênh ngân hàng.</p>
        <Form label="Gửi khai báo" submit={async data => save('/declarations', {
          reference: str(data, 'reference'), amount: number(data, 'amount'), paidOn: str(data, 'paidOn'),
          evidenceNote: str(data, 'evidenceNote'), evidence: await attachment(data, 'file'),
        })}><Field label="Mã tham chiếu"><input name="reference" required /></Field>
          <Field label="Số tiền chuyển (đồng)"><input type="number" min="1" name="amount" required defaultValue={assignment.feeAmount} /></Field>
          <Field label="Ngày chuyển"><input type="date" name="paidOn" required /></Field>
          <Field label="Mô tả minh chứng"><input name="evidenceNote" /></Field>
          <Field label="Ảnh minh chứng (tối đa 512 KB)" wide><input type="file" name="file" accept="image/png,image/jpeg,image/webp" /></Field>
        </Form></Panel>}
      <Panel title="Khai báo đã ghi nhận">{details.declarations.length ? <ul className="plain-list">{details.declarations.map(item => <li className="entry" key={item._id}>
        <div className="row"><div><strong className="tabular">{item.reference} · {vnd(item.amount)}</strong><small>{showDate(item.paidOn)} · {item.evidenceNote || 'Ảnh đính kèm'}</small></div>
          <Pill value={item.status === 'confirmed' ? 'paid' : item.status === 'pending' ? 'reviewing' : 'rejected'} label={item.status === 'rejected' ? 'Đã bác' : undefined} /></div>
        {item.late && <p><Pill value="pending" label="Khai báo quá hạn" /></p>}
        {item.reason && <p>{item.reason}</p>}<EvidenceImage file={item.evidence} />
      </li>)}</ul> : <Empty>Chưa có khai báo chuyển khoản.</Empty>}
        {staff && assignment.active && latest && <div className="reconcile-box">
          <h3>Đối soát giao dịch thực nhận</h3>
          <Form label="Xác nhận đã nhận đủ phí" submit={async data => save('/reconcile', {
            declarationId: latest._id, reference: str(data, 'reference'), amount: number(data, 'amount'), paidOn: str(data, 'paidOn'),
          })}><Field label="Mã giao dịch trên sao kê"><input name="reference" required /></Field>
            <Field label="Tiền thực nhận (đồng)"><input type="number" name="amount" min="1" required /></Field>
            <Field label="Ngày thực nhận"><input type="date" name="paidOn" required defaultValue={latest.paidOn} /></Field>
          </Form>
          <details><summary>Bác khai báo</summary><Form label="Lưu lý do bác" submit={async data => save('/reject-declaration', {
            declarationId: latest._id, reason: str(data, 'reason'),
          })}><Field label="Lý do" wide><textarea name="reason" rows={2} required /></Field></Form></details>
        </div>}
      </Panel>
      {staff && <><div className="columns"><Panel title="Mốc dạy thực tế">
        {assignment.lesson && <p className="muted">{showDate(assignment.lesson.startOn)} – {showDate(assignment.lesson.endOn)} · {assignment.lesson.basis}</p>}
        {(assignment.active && assignment.paymentStatus === 'paid' || needsLessonEnd) && <details><summary>{needsLessonEnd ? 'Bổ sung ngày kết thúc dạy' : 'Ghi mốc và căn cứ'}</summary>
          <Form label="Lưu mốc dạy" submit={async data => save('/lesson', { parentAgreedOn: str(data, 'parentAgreedOn'), tutorAgreedOn: str(data, 'tutorAgreedOn'),
            startOn: str(data, 'startOn'), endOn: str(data, 'endOn') || undefined, basis: str(data, 'basis') })}>
            <Field label="Ngày phụ huynh đồng ý"><input type="date" name="parentAgreedOn" required readOnly={needsLessonEnd} defaultValue={assignment.lesson?.parentAgreedOn} /></Field>
            <Field label="Ngày gia sư đồng ý"><input type="date" name="tutorAgreedOn" required readOnly={needsLessonEnd} defaultValue={assignment.lesson?.tutorAgreedOn} /></Field>
            <Field label="Bắt đầu dạy"><input type="date" name="startOn" required readOnly={needsLessonEnd} defaultValue={assignment.lesson?.startOn} /></Field>
            <Field label="Kết thúc dạy"><input type="date" name="endOn" min={assignment.lesson?.startOn} required={needsLessonEnd} defaultValue={assignment.lesson?.endOn} /></Field>
            <Field label="Căn cứ thỏa thuận" wide><input name="basis" required readOnly={needsLessonEnd} defaultValue={assignment.lesson?.basis} /></Field>
          </Form></details>}
        {!assignment.lesson && assignment.paymentStatus !== 'paid' && <Empty>Chờ hoàn tất bàn giao.</Empty>}
      </Panel>
      {assignment.active && <Panel title="Xử lý hủy lần giao">
        <ActionDialog trigger="Ghi nhận hủy" title="Hủy lần giao"
          description={`Hủy lần giao ${assignment.requestCode} của ${assignment.tutorName} sẽ thu hồi quyền xem liên hệ phụ huynh. Khoản thu đã ghi nhận vẫn có trong lịch sử.`}
          submitLabel="Xác nhận hủy lần giao" submit={async data => save('/cancel', {
            ...await incidentInput(data), stillNeeded: str(data, 'stillNeeded') === 'yes', endOn: str(data, 'endOn') || undefined,
          })}>
          <CancelFields assignment={assignment} events={details.incidents ?? []}>
            {assignment.lesson && <Field label="Ngày kết thúc dạy"><input type="date" name="endOn" min={assignment.lesson.startOn} defaultValue={assignment.lesson.endOn} /></Field>}
            <Field label="Phụ huynh còn nhu cầu?" wide={!assignment.lesson}><select name="stillNeeded"><option value="yes">Còn nhu cầu · Tuyển lại cùng đơn</option><option value="no">Hết nhu cầu · Hủy đơn</option></select></Field>
          </CancelFields>
        </ActionDialog>
      </Panel>}</div>
      <Panel title="Sự cố và xử lý" action={<span className="staff-only-badge"><Lock size={13} /> Nội bộ CLB</span>}>
        <ReportIncident requestId={assignment.requestId} targets={[assignment]} events={details.incidents ?? []} refresh={state.refresh} />
        <IncidentLog events={details.incidents ?? []} />
      </Panel>
      {!assignment.active && <Panel title="Hoàn phí hoặc hoàn trả"><p className="muted">{assignment.refundPolicy.name}. Chỉ ghi các khoản đã được đối soát vào lần giao.</p>
        {details.receipts.length > 0 && <details><summary>Lập hồ sơ hoàn</summary><Form label="Lưu hồ sơ hoàn" submit={async data => save('/refunds', {
          receiptId: str(data, 'receiptId'), kind: str(data, 'kind'), weeks: number(data, 'weeks'), basis: str(data, 'basis'),
        })}><Field label="Khoản thu"><select name="receiptId" required>{details.receipts.map(item => <option key={item._id} value={item._id}>{item.reference} · {vnd(item.amount)}</option>)}</select></Field>
          <Field label="Loại xử lý"><select name="kind"><option value="refund">Hoàn phí nhận lớp</option><option value="return">Hoàn trả khoản thu</option></select></Field>
          <Field label="Số tuần dạy đã xác minh"><input name="weeks" type="number" min="0" defaultValue="0" required /></Field>
          <Field label="Căn cứ xét hoàn" wide><textarea name="basis" required rows={2} /></Field>
        </Form></details>}
        {details.refunds.map(item => <div className="entry" key={item._id}><div className="row"><div><strong>{item.kind === 'refund' ? 'Hoàn phí nhận lớp' : 'Hoàn trả khoản thu'}</strong>
          <small>Hạn mức {vnd(item.entitled)} · Duyệt {vnd(item.approved)} · Chi {vnd(item.disbursed)}</small></div><Pill value={item.status} /></div>
          {item.status === 'proposed' && <Form label="Duyệt hồ sơ" submit={async data => {
            await api('/refunds/' + item._id + '/approve', 'POST', { amount: number(data, 'amount') }); state.refresh();
          }}><Field label="Tiền duyệt (đồng)"><input name="amount" type="number" min="0" max={item.entitled} defaultValue={item.entitled} required /></Field></Form>}
          {item.status === 'authorized' && <Form label="Ghi khoản thực chi" submit={async data => {
            await api('/refunds/' + item._id + '/disburse', 'POST', { reference: str(data, 'reference'), amount: number(data, 'amount') }); state.refresh();
          }}><Field label="Tham chiếu thực chi"><input name="reference" required /></Field>
            <Field label="Tiền thực chi (đồng)"><input name="amount" type="number" min="1" max={item.approved - item.disbursed} required /></Field></Form>}
        </div>)}
      </Panel>}
      </>}
    </>}
  </Load></>;
}
