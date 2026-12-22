import { extendedApi } from '../domain.ts';
import { formatSchedule, readWeeklySchedule, scheduleError, type WeeklySlot } from '../schedule.ts';
import { salaryInWords } from '../salary.ts';
import { ScheduleEditor } from '../components/schedule.tsx';
import '../styles/order-form.css';
import { IncidentLog, ReportIncident, Warning } from '../components/incidents.tsx';
import * as Tabs from '@radix-ui/react-tabs';
import { ArrowLeft, ArrowRight, Banknote, CalendarDays, CheckCircle2, ClipboardList, Lock, MapPin, Monitor, Plus, ShieldCheck, UsersRound } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { Application, Assignment, Incident, Parent, PublicClass, StaffRequestPreview, StatusEntry, TutoringRequest, User } from '../domain.ts';
import { isOtherArea, isOtherSubject, isOtherGrade, areas, city, districts, grades, normalizeChoice, subjects, teachingAddress } from '../choices.ts';
import { ActionDialog } from '../components/action-dialog.tsx';
import { ChoiceField } from '../components/choice.tsx';
import { subjectStyle } from '../components/club.tsx';
import { Action, api, Empty, Field, Form, Load, number, PageHead, Panel, Pill, showDate, statusLabel, str, useResource, vnd } from '../components/ui.tsx';

type Candidate = Application & { warningCount?: number };

interface RequestDetails {
  request: TutoringRequest;
  parent?: Parent;
  history?: StatusEntry[];
  applications?: Candidate[];
  assignments?: Assignment[];
  incidents?: Incident[];
}

function teachingMode(mode: TutoringRequest['mode']) {
  if (mode === 'online') return 'Trực tuyến';
  if (mode === 'onsite') return 'Trực tiếp';
  return 'Chưa ghi hình thức';
}

export function Timeline({ entries }: { entries: Pick<StatusEntry, '_id' | 'from' | 'to' | 'at' | 'actorName'>[] }) {
  return entries.length ? <ol className="timeline">{entries.map(item => <li key={item._id}>
    <div><strong>{item.from ? `${statusLabel(item.from)} → ` : ''}{statusLabel(item.to)}</strong><small>{item.actorName}</small></div><time>{showDate(item.at)}</time>
  </li>)}</ol> : <Empty>Chưa phát sinh thay đổi.</Empty>;
}

function RequestForm({ details, saved }: { details?: RequestDetails; saved: (id: string) => void }) {
  const request = details?.request;
  const parent = details?.parent;
  const [mode, setMode] = useState(request?.mode ?? 'onsite');
  const [address, setAddress] = useState(request?.mode === 'online' ? '' : parent?.address ?? '');
  const initialArea = request?.mode === 'online' ? '' : normalizeChoice(request?.area ?? '', districts);
  const [district, setDistrict] = useState(initialArea && !districts.includes(initialArea) ? '__other__' : initialArea);
  const [customArea, setCustomArea] = useState(district === '__other__' ? initialArea : '');
  const otherArea = district === '__other__';
  const [salary, setSalary] = useState(String(request?.monthlySalary ?? ''));
  const original = request?.weeklySlots ?? readWeeklySchedule(request?.schedule ?? '');
  const [slots, setSlots] = useState<WeeklySlot[]>(original);
  const legacy = request?.schedule && !original.length;
  const weeklySlots = slots.filter(slot => slot.days.length || slot.start || slot.end);
  const issue = scheduleError(weeklySlots);
  const onsite = mode === 'onsite';
  const words = salaryInWords(Number(salary));
  return <Form className="order-form" label={request ? 'Lưu thay đổi' : 'Lưu yêu cầu nháp'} submit={async data => {
    if (legacy && !weeklySlots.length) throw new Error('Hãy chọn lại lịch học trước khi lưu thay đổi.');
    if (issue) throw new Error(issue);
    const body = { parentName: str(data, 'parentName'), parentPhone: str(data, 'parentPhone'),
      parentAddress: onsite ? address.trim() : '', area: onsite ? (otherArea ? customArea.trim() : district) : (extendedApi ? '' : 'Toàn quốc'), city: onsite ? city : undefined,
      confirmedLocalArea: onsite && otherArea && data.has('confirmedLocalArea'),
      subject: str(data, 'subject'), grade: str(data, 'grade'), mode,
      ...(extendedApi ? { weeklySlots } : { schedule: formatSchedule(weeklySlots) }),
      monthlySalary: number(data, 'monthlySalary'), requirements: str(data, 'requirements') };
    const updated = await api<TutoringRequest>(request ? '/requests/' + request._id : '/requests', request ? 'PUT' : 'POST', body);
    saved(updated._id);
  }}>
    <Field label="Tên phụ huynh"><input name="parentName" required maxLength={120} defaultValue={parent?.name} /></Field>
    <Field label="Số điện thoại phụ huynh"><input type="tel" name="parentPhone" required maxLength={16} defaultValue={parent?.phone} /></Field>
    <ChoiceField label="Môn học" name="subject" options={subjects} placeholder="Chọn môn học" defaultValue={request?.subject} required maxLength={120} />
    <ChoiceField label="Khối lớp" name="grade" options={grades} placeholder="Chọn khối lớp" defaultValue={request?.grade} required maxLength={80} />
    <Field label="Hình thức dạy">
      <select name="mode" value={mode} onChange={event => setMode(event.target.value as 'onsite' | 'online')}>
        <option value="onsite">Trực tiếp</option><option value="online">Trực tuyến</option>
      </select>
    </Field>
    <Field label="Lương tháng (đồng)">
      <input name="monthlySalary" type="number" min={1} max={1_000_000_000} step={1} inputMode="numeric"
        placeholder="Nhập số tiền" value={salary} aria-describedby="salary-words"
        onKeyDown={e => { if (['e','E','+','-','.',','].includes(e.key)) e.preventDefault(); }}
        onChange={e => { if (/^\d*$/.test(e.target.value)) setSalary(e.target.value); }} />
      <small id="salary-words" aria-live="polite">{salary && (words || 'Nhập số tiền từ 1 đến 1.000.000.000 đồng.')}</small>
    </Field>
    {onsite ? <div className="wide location-fields">
      <Field label="Thành phố"><input value={city} readOnly /></Field>
      <Field label="Quận / huyện">
        <select name="area" value={district} onChange={e => setDistrict(e.target.value)}>
          <option value="">Chọn quận / huyện</option>
          {districts.map(item => <option key={item}>{item}</option>)}<option value="__other__">Khác</option>
        </select>
      </Field>
      {otherArea && <><Field label="Khu vực khác thuộc TP.HCM"><input required value={customArea} maxLength={120}
        onChange={e => setCustomArea(e.target.value)} placeholder="Tên khu vực, không ghi số nhà" /></Field>
        <label className="check confirm-area"><input type="checkbox" name="confirmedLocalArea" required /> Đã xác nhận khu vực này thuộc TP.HCM</label></>}
      <Field label="Địa chỉ dạy chi tiết" wide>
        <input name="parentAddress" placeholder="Số nhà, tên đường, phường / xã" maxLength={300} value={address} onChange={e => setAddress(e.target.value)} />
        <small>Khi đăng tuyển chỉ hiển thị khu vực. Gia sư nhận địa chỉ chi tiết sau khi hoàn tất bàn giao.</small>
      </Field>
    </div> : <div className="wide online-location"><Monitor size={18} /> Dạy trực tuyến trên toàn quốc. Không cần nhập địa chỉ nhà.</div>}
    {legacy && <p className="wide notice warn">Lịch cũ “{request.schedule}”. Vui lòng chọn lại ngày và giờ khi chỉnh sửa.</p>}
    <ScheduleEditor value={slots} onChange={setSlots} />
    {weeklySlots.length > 0 && !issue && <small className="wide schedule-preview">
      <CalendarDays size={16} /> {formatSchedule(weeklySlots)}
    </small>}
    <Field label="Yêu cầu đối với gia sư" wide><textarea rows={2} maxLength={800} name="requirements" defaultValue={request?.requirements} /></Field>
  </Form>;
}

export function RequestList({ open, waitingOnly, setWaitingOnly, initialCreate = false, initialStatus = '' }: {
  waitingOnly: boolean; setWaitingOnly: (value: boolean) => void;
  open: (id: string, candidateFilter?: string) => void; initialCreate?: boolean; initialStatus?: '' | 'recruiting' | 'assigned';
}) {
  const [create, setCreate] = useState(initialCreate);
  const [query, setQuery] = useState(initialStatus ? '?status=' + initialStatus : '');
  const [filterMode, setFilterMode] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const collection = useResource<StaffRequestPreview[]>('/requests' + query, !create);
  const applied = new URLSearchParams(query);
  const rows = (collection.data ?? []).filter(row =>
    (!applied.has('mode') || row.mode === applied.get('mode')) &&
    (!applied.has('otherSubjects') || isOtherSubject(row.subject)) &&
    (!applied.has('otherGrades') || isOtherGrade(row.grade)) &&
    (!applied.has('otherAreas') || (row.mode !== 'online' && isOtherArea(row.area))));
  const countsAvailable = rows.every(row => row.pendingCount != null);
  const waiting = rows.filter(row => row.status === 'recruiting' && (row.pendingCount ?? 0) > 0);
  if (create) return <><Back run={() => setCreate(false)}>Quay lại đơn tìm gia sư</Back>
    <PageHead title="Ghi nhận yêu cầu" description="Nhập thông tin phụ huynh đã cung cấp qua kênh tiếp nhận của CLB." />
    <Panel><RequestForm saved={open} /></Panel></>;
  const filters = (
    <form className="filters" aria-label="Lọc đơn" onSubmit={event => {
      event.preventDefault();
      const params = new URLSearchParams();
      for (const [key, value] of new FormData(event.currentTarget)) if (typeof value === 'string' && value.trim()) params.set(key, value.trim());
      setQuery(params.size ? '?' + params : '');
    }}>
      <ChoiceField label="Môn học" name="subject" options={subjects} placeholder="Tất cả môn" otherFilterName="otherSubjects" maxLength={120} />
      <ChoiceField label="Khối lớp" name="grade" options={grades} placeholder="Tất cả khối" otherFilterName="otherGrades" maxLength={80} />
      <Field label="Hình thức dạy"><select name="mode" value={filterMode} onChange={e => setFilterMode(e.target.value)}>
        <option value="">Tất cả hình thức</option><option value="onsite">Trực tiếp</option><option value="online">Trực tuyến</option>
      </select></Field>
      {filterMode === 'online'
        ? <Field label="Khu vực"><select disabled><option>Toàn quốc</option></select></Field>
        : <ChoiceField label="Khu vực" name="area" options={areas} placeholder="Tất cả khu vực" otherFilterName="otherAreas" maxLength={120} />}
      <Field label="Trạng thái"><select name="status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="">Tất cả trạng thái</option>
        {['draft', 'ready', 'recruiting', 'awaiting_payment', 'assigned', 'cancelled'].map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></Field>
      <div className="filter-actions"><button className="button secondary">Lọc</button><button className="button text" type="reset" onClick={() => {
        setFilterMode(''); setStatusFilter(''); setQuery(''); setWaitingOnly(false);
      }}>Xóa lọc</button></div>
    </form>
  );

  return <>
    <PageHead title="Đơn tìm gia sư" description="Tiếp nhận yêu cầu, đăng tuyển và theo dõi tiến độ của từng đơn."
      action={<button className="button primary" onClick={() => setCreate(true)}><Plus size={18} /> Ghi nhận yêu cầu</button>} />
      <Panel>{filters}</Panel>
      <Panel title="Danh sách đơn">
        <Load error={collection.error} pending={collection.data === undefined}>
          <div className="case-filters">
            <button className="button secondary" aria-pressed={!waitingOnly} onClick={() => setWaitingOnly(false)}>Tất cả · {rows.length}</button>
            <button className="button secondary" disabled={!countsAvailable} aria-pressed={waitingOnly} onClick={() => setWaitingOnly(true)}>
              {countsAvailable ? 'Có ứng viên chờ xét · ' + waiting.length + ' lớp' : 'Chưa có số liệu ứng viên'}
            </button>
          </div>
          <RequestTable requests={waitingOnly && countsAvailable ? waiting : rows} open={open} />
        </Load>
      </Panel>
  </>;
}

export function RequestTable({ requests, open }: { requests: StaffRequestPreview[]; open: (id: string, candidateFilter?: string) => void }) {
  if (!requests.length) return <Empty>Không có lớp phù hợp.</Empty>;
  return <div className="table-wrap"><table className="staff-orders"><thead><tr><th>Lớp</th><th>Khu vực</th><th>Lương tháng</th><th>Trạng thái</th><th>Ứng viên</th><th><span className="sr-only">Thao tác</span></th></tr></thead><tbody>
    {requests.map(item => <tr key={item._id}><td><strong>{item.subject} · {item.grade}</strong><small className="code-inline">{item.code}</small></td>
      <td>{item.mode === 'online' ? 'Trực tuyến' : item.area || '—'}</td><td className="nowrap tabular">{vnd(item.monthlySalary)}</td><td><Pill value={item.status} /></td>
      <td>{item.applicationCount == null
        ? <button type="button" className="applicants" onClick={() => open(item._id, '')}>Danh sách<span className="sr-only"> ứng viên {item.code}</span></button>
        : item.applicationCount > 0
        ? <button type="button" className="applicants" onClick={() => open(item._id, '')}>
            <span><UsersRound size={16} aria-hidden="true" />{item.applicationCount} ứng viên</span>
            {item.status === 'recruiting' && (item.pendingCount ?? 0) > 0 && <small>{item.pendingCount} chờ xét</small>}
            <span className="sr-only"> của {item.code}</span>
          </button>
        : <span className="no-applicants">{item.status === 'recruiting' ? 'Chưa có' : '—'}</span>}</td>
      <td><button className="button text" onClick={() => open(item._id)} aria-label={`Xem ${item.code}`}>Chi tiết <ArrowRight size={15} aria-hidden="true" /></button></td></tr>)}
  </tbody></table></div>;
}

export function Back({ run, children }: { run: () => void; children: string }) {
  return <button className="button text back" onClick={run}><ArrowLeft size={16} aria-hidden="true" /> {children}</button>;
}

function ClassInformation({ request, children }: {
  request: PublicClass & { requirements?: string };
  children?: ReactNode;
}) {
  return (
    <Panel title="Thông tin lớp">
      <dl className="data-grid info-grid">
        <div className="info-tile">
          <dt><MapPin size={15} aria-hidden="true" /> Khu vực</dt>
          <dd>{request.mode === 'online' ? 'Toàn quốc' : request.area || '—'}</dd>
        </div>
        <div className="info-tile">
          <dt><Monitor size={15} aria-hidden="true" /> Hình thức</dt>
          <dd>{request.mode ? <span className={'mode ' + request.mode}>{teachingMode(request.mode)}</span> : teachingMode(request.mode)}</dd>
        </div>
        <div className="info-tile">
          <dt><Banknote size={15} aria-hidden="true" /> Lương tháng</dt>
          <dd className="salary-dd">{vnd(request.monthlySalary)}</dd>
        </div>
        <div className="info-tile">
          <dt><CalendarDays size={15} aria-hidden="true" /> Lịch dự kiến</dt>
          <dd>{request.schedule || '—'}</dd>
        </div>
        {request.requirements !== undefined && <div className="info-tile wide">
          <dt><ClipboardList size={15} aria-hidden="true" /> Yêu cầu</dt>
          <dd>{request.requirements || '—'}</dd>
        </div>}
      </dl>
      {children}
    </Panel>
  );
}

function ClassDetailHeader({ item, staff = false, action }: {
  item: PublicClass;
  staff?: boolean;
  action?: ReactNode;
}) {
  const { Icon, tone } = subjectStyle(item.subject);
  return <header className={staff ? 'request-heading request-heading-staff' : 'request-heading'}>
    <div className="request-heading-main">
      <span className={'subject-icon ' + tone} aria-hidden="true"><Icon size={26} /></span>
      <div>
        <div className="request-meta-row">
          <p className="request-code">{item.code}</p>
          <Pill value={item.status} />
        </div>
        <h1>{item.subject} · {item.grade}</h1>
      </div>
    </div>
    <div className="request-heading-aside">
      {!staff && item.monthlySalary != null && <div className="salary-callout">
        <small>Mức lương dự kiến</small>
        <strong>{vnd(item.monthlySalary)}<span> / tháng</span></strong>
      </div>}
      {action}
    </div>
  </header>;
}

function ApplyNotice() {
  return <div className="privacy-callout">
    <ShieldCheck size={18} aria-hidden="true" />
    <div>
      <strong>Bảo mật thông tin phụ huynh</strong>
      <p>Liên hệ phụ huynh chỉ được mở cho gia sư được giao lớp sau khi CLB đối soát đủ phí nhận lớp.</p>
    </div>
  </div>;
}

export function PublicRequestView({ id, back, signIn }: { id: string; back: () => void; signIn: () => void }) {
  const details = useResource<PublicClass>('/public/requests/' + id);
  const item = details.data;
  return <>
    <Back run={back}>Quay lại lớp đang tuyển</Back>
    <Load error={details.error} pending={!item}>
      {item && <>
        <ClassDetailHeader item={item} />
        <div className="detail-layout">
          <ClassInformation request={item} />
          <Panel title="Nhận lớp qua CLB">
            <div className="apply-sidebar">
              <p className="muted">Đăng nhập bằng tài khoản gia sư đã được CLB duyệt hồ sơ để gửi ứng tuyển cho lớp này.</p>
              <button type="button" className="button primary full-width" onClick={signIn}>Đăng nhập để ứng tuyển</button>
              <ApplyNotice />
            </div>
          </Panel>
        </div>
      </>}
    </Load>
  </>;
}

function CandidatePanel({ initialFilter, request, applications, refresh, openAssignment, openProfile }: {
  initialFilter?: string;
  request: TutoringRequest;
  applications: Candidate[];
  refresh: () => void;
  openAssignment: (id: string) => void;
  openProfile: (id: string, alertsOnly?: boolean, filter?: string) => void;
}) {
  const [filter, setFilter] = useState(initialFilter ?? '');
  const filteredApplications = applications.filter(item => !filter || item.status === filter);
  const recruiting = request.status === 'recruiting';

  return (
    <Panel title="Ứng tuyển và xét chọn" action={<span className="count">{applications.length} hồ sơ</span>}>
      {!!applications.length && <div className="candidate-filter">
        <Field label="Trạng thái ứng tuyển">
          <select value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="">Tất cả trạng thái</option>
            <option value="pending">Chờ xét duyệt</option>
            <option value="accepted">Đã chấp thuận</option>
            <option value="rejected">Đã từ chối</option>
          </select>
        </Field>
      </div>}
      {filteredApplications.length ? <ul className="cards">
        {filteredApplications.map(item => <li key={item._id} className="subcard">
          <div className="row">
            <div className="candidate-id">
              <span className="avatar" aria-hidden="true">{item.tutorName.trim().split(/\s+/).at(-1)?.charAt(0).toUpperCase()}</span>
              <div><div className="case-identity">
                <button type="button" className="case-name" onClick={() => openProfile(item.tutorId, false, filter)}>{item.tutorName}</button>
                <Warning count={item.warningCount ?? 0} onClick={() => openProfile(item.tutorId, true, filter)} />
              </div><small>{showDate(item.createdAt)}</small></div>
            </div>
            <Pill value={item.status} label={item.status === 'pending' ? 'Chờ xét duyệt' : undefined} />
          </div>
          {item.reason && <p className="muted">{item.reason}</p>}
          <div className="actions candidate-actions">
            <button className="button text" onClick={() => openProfile(item.tutorId, false, filter)}>Xem hồ sơ gia sư <ArrowRight size={15} aria-hidden="true" /></button>
            {recruiting && item.status === 'pending' && <Action quiet run={async () => {
              await api('/applications/' + item._id + '/review', 'POST', { decision: 'accepted' });
              refresh();
            }}>Chấp thuận</Action>}
            {recruiting && item.status === 'accepted' && <ActionDialog
              trigger="Xác nhận giao lớp" title="Xác nhận giao lớp"
              description={`Giao đơn ${request.code} cho ${item.tutorName}. CLB sẽ xác nhận khoản thực nhận trước khi mở liên hệ phụ huynh.`}
              submitLabel="Giao lớp và chốt phí" submit={async data => {
                const result = await api<Assignment>('/requests/' + request._id + '/assign', 'POST', {
                  applicationId: item._id, tutorAgreed: data.has('agreed'), feeRate: number(data, 'feeRate'),
                });
                openAssignment(result._id);
              }}>
              <Field label="Tỷ lệ phí nhận lớp (%)"><input name="feeRate" required type="number" step="0.01" min="0.01" max="100" /></Field>
              <label className="check wide"><input type="checkbox" name="agreed" required /> Gia sư đã đồng ý nhận lớp</label>
            </ActionDialog>}
          </div>
          {recruiting && item.status === 'pending' && <details>
            <summary>Từ chối ứng tuyển</summary>
            <Form label="Lưu lý do" submit={async data => {
              await api('/applications/' + item._id + '/review', 'POST', { decision: 'rejected', reason: str(data, 'reason') });
              refresh();
            }}>
              <Field label="Lý do từ chối" wide><input required name="reason" /></Field>
            </Form>
          </details>}
        </li>)}
      </ul> : <Empty>{applications.length ? 'Không có ứng viên theo bộ lọc.' : 'Chưa có gia sư ứng tuyển.'}</Empty>}
    </Panel>
  );
}

export function RequestView({ user, id, back, openAssignment, openProfile, candidateFilter }: { candidateFilter?: string; user: User; id: string; back: () => void;
  openAssignment: (id: string) => void; openProfile: (id: string, alertsOnly?: boolean, filter?: string) => void;
}) {
  const details = useResource<RequestDetails>('/requests/' + id, user.role === 'staff');
  const [editing, setEditing] = useState(false);
  const [application, setApplication] = useState('');
  const [tab, setTab] = useState(candidateFilter !== undefined ? 'candidates' : 'overview');
  const topic = details.data?.request;
  const parent = details.data?.parent;
  const applications = details.data?.applications ?? [];
  const assignments = details.data?.assignments ?? [];
  const activeAssignment = assignments.find(item => item.active);
  const staff = user.role === 'staff';
  const change = (name: string) => async () => { await api('/requests/' + id + '/' + name, 'POST'); details.refresh(); };
  return <><Back run={back}>{staff ? 'Quay lại đơn tìm gia sư' : 'Quay lại lớp đang tuyển'}</Back>
    <Load error={details.error} pending={!topic}>
      {topic && <>
        <ClassDetailHeader item={topic} staff={staff} action={
          staff && activeAssignment ? <button type="button" className="button primary" onClick={() => openAssignment(activeAssignment._id)}>
            Mở lần giao và đối soát <ArrowRight size={16} aria-hidden="true" />
          </button> : undefined
        } />
        {!staff ? <div className="detail-layout">
          <ClassInformation request={topic} />
          <Panel title="Ứng tuyển nhận lớp">
            <div className="apply-sidebar">
              {application ? <div className="notice success apply-done" role="status">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>Đã gửi ứng tuyển.</span>
                </div>
                : <>
                  <p className="muted">Kiểm tra kỹ lịch học, khu vực và yêu cầu trước khi gửi ứng tuyển cho CLB xét chọn.</p>
                  <Action run={async () => setApplication((await api<Application>('/requests/' + id + '/applications', 'POST'))._id)}>Ứng tuyển nhận lớp</Action>
                </>}
              <ApplyNotice />
            </div>
          </Panel>
        </div> : <Tabs.Root className="request-detail" value={tab} onValueChange={setTab}>
          <Tabs.List className="request-tabs" aria-label="Chi tiết đơn lớp">
            <Tabs.Trigger value="overview">Tổng quan</Tabs.Trigger>
            <Tabs.Trigger value="candidates">
              Ứng viên{applications.length > 0 && <span className="tab-badge" aria-hidden="true">{applications.length}</span>}
            </Tabs.Trigger>
            <Tabs.Trigger value="assignments">
              Lần giao{assignments.length > 0 && <span className="tab-badge" aria-hidden="true">{assignments.length}</span>}
            </Tabs.Trigger>
            <Tabs.Trigger value="history">Lịch sử</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content className="request-tab-content" value="overview">
            <div className="columns">
              <ClassInformation request={topic} />
              <Panel title="Liên hệ phụ huynh" action={<span className="staff-only-badge"><Lock size={13} aria-hidden="true" /> Nội bộ CLB</span>}>
                <dl className="data-grid info-grid">
                  <div className="info-tile"><dt>Họ tên</dt><dd>{parent?.name || '—'}</dd></div>
                  <div className="info-tile"><dt>Điện thoại</dt><dd className="tabular">{parent?.phone || '—'}</dd></div>
                  <div className="info-tile wide"><dt>Địa chỉ</dt><dd>{teachingAddress(topic, parent?.address ?? '') || '—'}</dd></div>
                </dl>
              </Panel>
            </div>
            {activeAssignment && <Panel title="Lần giao hiện tại">
              <div className="row">
                <div><strong>{activeAssignment.tutorName}</strong><small>Đã chốt phí {vnd(activeAssignment.feeAmount)}</small></div>
                <Pill value={activeAssignment.paymentStatus} />
              </div>
            </Panel>}
            {['draft', 'ready'].includes(topic.status) && <Panel title={editing ? 'Cập nhật yêu cầu' : 'Chuẩn bị đăng tuyển'}>
              {editing ? <RequestForm details={details.data} saved={() => { setEditing(false); details.refresh(); }} /> : <div className="actions">
                <button className="button secondary" onClick={() => setEditing(true)}>Sửa thông tin</button>
                {topic.status === 'draft' && <Action run={change('complete')}>Hoàn thiện đơn</Action>}
                {topic.status === 'ready' && <Action run={change('publish')}>Đăng tuyển</Action>}
              </div>}
            </Panel>}
          </Tabs.Content>
          <Tabs.Content className="request-tab-content" value="candidates">
            <CandidatePanel initialFilter={candidateFilter} request={topic} applications={applications} refresh={details.refresh}
              openAssignment={openAssignment} openProfile={openProfile} />
          </Tabs.Content>
          <Tabs.Content className="request-tab-content" value="assignments">
            <Panel title="Lần giao lớp">{assignments.length ? <ul className="plain-list">{assignments.map(item => <li className="row" key={item._id}>
              <div><strong>{item.tutorName}</strong><small>{item.active ? statusLabel(item.paymentStatus) : 'Đã hủy'}</small></div>
              <button className="button text" onClick={() => openAssignment(item._id)}>Mở lần giao <ArrowRight size={15} aria-hidden="true" /></button></li>)}</ul> : <Empty>Đơn chưa có lần giao.</Empty>}</Panel>
          </Tabs.Content>
          <Tabs.Content className="request-tab-content" value="history">
            <div className="columns">
              <Panel title="Lịch sử trạng thái"><Timeline entries={details.data?.history ?? []} /></Panel>
              <Panel title="Sự cố và xử lý">
                <ReportIncident requestId={id} targets={assignments} events={details.data?.incidents ?? []} refresh={details.refresh} />
                <IncidentLog events={details.data?.incidents ?? []} />
                {['draft', 'ready', 'recruiting'].includes(topic.status) && <div className="danger-zone"><ActionDialog
                  trigger="Hủy đơn" title="Hủy đơn tìm gia sư" description={`Đơn ${topic.code} sẽ chuyển sang Đã hủy.`}
                  submitLabel="Xác nhận hủy đơn" submit={async data => {
                    await api('/requests/' + id + '/cancel', 'POST', { reason: str(data, 'reason') });
                    details.refresh();
                  }}>
                  <Field label="Căn cứ hủy" wide><textarea name="reason" required rows={2} /></Field>
                </ActionDialog></div>}
              </Panel>
            </div>
          </Tabs.Content>
        </Tabs.Root>}
      </>}
    </Load></>;
}

export function Applications() {
  const state = useResource<Application[]>('/applications', true);
  return <><PageHead title="Ứng tuyển của tôi" description="Theo dõi kết quả CLB xét duyệt từng lớp bạn đã ứng tuyển." />
    <Panel title="Lịch sử ứng tuyển" action={state.data && <span className="count">{state.data.length} đơn</span>}><Load pending={state.data === undefined} error={state.error}>
      {state.data?.length ? <ul className="plain-list">{state.data.map(item => <li className="row" key={item._id}>
        <div><strong>{item.subject} · {item.grade}</strong><small className="code-inline">{item.requestCode} · {showDate(item.createdAt)}</small>{item.reason && <small>{item.reason}</small>}</div>
        <Pill value={item.status} label={item.status === 'pending' ? 'Chờ xét duyệt' : undefined} />
      </li>)}</ul> : <Empty>Bạn chưa ứng tuyển lớp nào.</Empty>}
    </Load></Panel></>;
}
