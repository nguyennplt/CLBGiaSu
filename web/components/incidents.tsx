import * as Dialog from '@radix-ui/react-dialog';
import { ChevronRight, History, ImagePlus, Lock, Paperclip, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { extendedApi, type Assignment, causes, sources, flaggedCases, type Evidence, type Incident, type TutorHistoryRow } from '../domain.ts';
import { ActionDialog } from './action-dialog.tsx';
import { api, attachment, Empty, Field, Load, Panel, Pill, showDate, str, useResource } from './ui.tsx';
import '../styles/incidents.css';

export function Warning({ count, onClick }: { count: number; onClick?: () => void }) {
  if (!count) return null;
  const text = <><History size={15} aria-hidden="true" /> Cần lưu ý ({count})</>;
  return onClick ? <button type="button" className="case-badge" onClick={onClick}>{text}</button>
    : <span className="case-badge">{text}</span>;
}

const actionLabels = { reported: 'Tiếp nhận', resolved: 'Kết quả xử lý', cancelled: 'Đã hủy', reopened: 'Hủy lần giao và tuyển lại' };

function Photo({ id }: { id: string }) {
  const { data, error } = useResource<Evidence>('/incidents/' + id + '/evidence');
  return <Load pending={!data} error={error}>{data &&
    <a href={data.dataUrl} download={data.name}><img className="case-photo" src={data.dataUrl} alt="Ảnh minh chứng sự cố" />Tải ảnh</a>}
  </Load>;
}

export function IncidentLog({ events }: { events: Incident[] }) {
  return <div className="case-log">{events.map(event =>
    <article className="entry" key={event._id}>
      <div className="row"><b>{actionLabels[event.action]}</b>
        {event.flagged && <span className="case-badge"><History size={14} /> Cần lưu ý</span>}</div>
      <p>{event.reason}</p>
      {event.source && <small>Bên đề nghị: {event.source} · Nguyên nhân: {event.cause}</small>}
      {event.internalNote && <p className="case-note">Ghi chú nội bộ · {event.internalNote}</p>}
      <small>{event.staff} · {showDate(event.at)}</small>
      {event.hasEvidence && <Dialog.Root>
        <Dialog.Trigger className="button text"><Paperclip size={15} /> Xem ảnh minh chứng</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="action-dialog-overlay" />
          <Dialog.Content className="action-dialog">
            <div className="dialog-header"><Dialog.Title className="action-dialog-title">Minh chứng nội bộ</Dialog.Title>
              <Dialog.Close className="icon-button" aria-label="Đóng ảnh"><X size={18} /></Dialog.Close></div>
            <Dialog.Description>{event.reason}</Dialog.Description><Photo id={event._id} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>}
    </article>)}</div>;
}

export function TutorHistory({ id, tutorName, alertsOnly, openAssignment }: {
  id: string; tutorName: string; alertsOnly: boolean; openAssignment: (id: string) => void;
}) {
  const detailed = extendedApi || alertsOnly;
  const history = useResource<Array<TutorHistoryRow & Partial<Assignment>>>(
    detailed ? '/profiles/' + id + '/history' : '/assignments', true);
  const [filter, setFilter] = useState(alertsOnly ? 3 : 0);
  const filters = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (alertsOnly && history.data) filters.current?.scrollIntoView({ block: 'start' });
  }, [alertsOnly, history.data]);
  const rows = (history.data ?? []).filter(row => detailed || row.tutorId === id)
    .map(row => ({ ...row, events: row.events ?? [] }));
  const total = flaggedCases(rows.flatMap(row => row.events)).size;
  const active = rows.filter(row => row.active).length;
  const tabs = ['Tất cả · ' + rows.length, 'Còn hiệu lực · ' + active, 'Đã trả hoặc hủy · ' + (rows.length - active), ...(detailed ? ['Cần lưu ý · ' + total] : [])];
  const visible = rows.filter(row => [true, row.active, !row.active, flaggedCases(row.events).size > 0][filter]);
  return <Panel title={'Lịch sử nhận và trả lớp · ' + tutorName} action={<span className="staff-only-badge"><Lock size={13} /> Nội bộ CLB</span>}>
    <Load pending={!history.data} error={history.error}>
      <div className="case-filters history-filters" ref={filters}>{tabs.map((label, i) =>
        <button key={i} className={i === 3 ? 'case-badge' : 'button secondary'} aria-pressed={filter === i}
          onClick={() => setFilter(i)}>{i === 3 && <History size={15} />}{label}</button>)}</div>
      {!visible.length ? <Empty>Không có lần giao phù hợp.</Empty> : visible.map(row => {
        const flags = flaggedCases(row.events);
        const events = filter === 3 ? row.events.filter(e => flags.has(e.caseId ?? e._id)) : row.events;
        const images = events.filter(e => e.hasEvidence).length;
        const returned = events.some(e => ['cancelled', 'reopened'].includes(e.action) && e.source === 'Gia sư');
        return <details key={filter + row._id} className="case-details" open={filter === 3}>
          <summary><span><b>{row.requestCode}</b><small>{row.subject} · {row.grade}</small></span>
            <span>{showDate(row.assignedAt)}<small>{row.active ? 'đến nay' : 'đến ' + showDate(row.cancelledAt)}</small></span>
            <span><Pill value={row.active ? row.paymentStatus : 'cancelled'} label={row.active ?
              (row.lesson ? 'Đang dạy' : row.paymentStatus === 'paid' ? 'Đã giao' : 'Chờ thanh toán') : returned ? 'Đã trả lớp' : 'Đã hủy'} /></span>
            <span><Warning count={flags.size} /><small>{events[0]?.reason ?? row.cancellationReason ?? (detailed ? 'Chưa có sự cố' : '')}</small></span>
            <span className="case-more">{images > 0 ? <><Paperclip size={14} /> {images} ảnh</> : 'Chi tiết'}<ChevronRight size={16} /></span>
          </summary>
          <IncidentLog events={events} />
          <button className="button text" onClick={() => openAssignment(row._id)}>Mở lần giao <ChevronRight size={15} /></button>
        </details>;
      })}
    </Load>
  </Panel>;
}

function ImageField() {
  const [image, setImage] = useState<Evidence>();
  const [error, setError] = useState('');
  const [key, reset] = useState(0);
  return <div className="wide case-upload">
    <label><ImagePlus size={17} /> {image ? 'Đổi ảnh minh chứng' : 'Thêm ảnh minh chứng (nếu có)'}
      <input key={key} className="sr-only" type="file" name="casePhoto" accept="image/png,image/jpeg,image/webp" onChange={async event => {
        const input = event.currentTarget;
        setError(''); setImage(undefined);
        try { setImage(await attachment(new FormData(input.form!), 'casePhoto')); }
        catch (e) { input.value = ''; setError((e as Error).message); }
      }} /></label>
    <small>PNG, JPEG hoặc WebP · Tối đa 512 KB</small>
    {error && <p role="alert" className="notice error">{error}</p>}
    {image && <div className="row"><img src={image.dataUrl} alt="Xem trước minh chứng" />
      <button className="button text" type="button" onClick={() => { reset(key + 1); setImage(undefined); }}>Gỡ ảnh</button></div>}
  </div>;
}

type Target = { _id: string; tutorName: string; active: boolean };
function CaseFields({ events, targets, cancel, children }: { children?: ReactNode; events: Incident[]; targets: Target[]; cancel: boolean }) {
  const [action, setAction] = useState(cancel ? 'cancelled' : 'reported');
  const [target, setTarget] = useState(targets.find(t => t.active)?._id ?? (targets.length === 1 ? targets[0]._id : ''));
  const [caseId, setCase] = useState('');
  const [cause, setCause] = useState<string>(causes[0]);
  const roots = events.filter(e => !e.caseId && e.assignmentId === (target || undefined));
  const linked = roots.find(e => e._id === caseId);
  const already = !!linked && flaggedCases(events).has(linked._id);
  const canFlag = !already && !!target && action !== 'reported' && cause === 'Gia sư';
  function selectCase(value: string) {
    setCase(value);
    setCause(roots.find(e => e._id === value)?.cause ?? causes[0]);
  }
  return <>
    {!cancel && <Field label="Loại ghi nhận" wide>
      <select name="action" value={action} onChange={e => { setAction(e.target.value); selectCase(''); }}>
        <option value="reported">Tiếp nhận sự cố</option><option value="resolved">Kết quả xử lý</option>
      </select></Field>}
    {!extendedApi && <p className="wide notice warn">Máy chủ hiện chỉ lưu nội dung sự việc và kết quả xử lý. Bên đề nghị, nguyên nhân, ghi chú, ảnh và nhãn lưu ý chỉ để xem thử.</p>}
    {!cancel && targets.length > 0 && <Field label="Lần giao liên quan" wide>
      <select name="assignmentId" value={target} onChange={e => { setTarget(e.target.value); selectCase(''); }}>
        <option value="">Chỉ ghi trên đơn</option>
        {targets.map((t,i) => <option key={t._id} value={t._id}>{t.tutorName} · Lần {targets.length - i} · {t.active ? 'Còn hiệu lực' : 'Đã hủy'}</option>)}
      </select></Field>}
    {action !== 'reported' && roots.length > 0 && <Field label="Sự cố liên quan" wide>
      <select name="caseId" value={caseId} onChange={e => selectCase(e.target.value)}>
        <option value="">Ghi nhận mới</option>
        {roots.map(e => <option key={e._id} value={e._id}>{showDate(e.at)} · {e.reason}</option>)}
      </select></Field>}
    <Field key={caseId} label={cancel ? 'Bên đề nghị hủy' : 'Nguồn phản ánh'}>
      <select name="source" defaultValue={linked?.source}>{sources.map(v => <option key={v}>{v}</option>)}</select>
    </Field>
    <Field label="Nguyên nhân thuộc về"><select value={cause} onChange={e => setCause(e.target.value)} name="cause">
      {causes.map(v => <option key={v}>{v}</option>)}</select></Field>
    <Field label={cancel ? 'Căn cứ hủy' : action === 'reported' ? 'Nội dung sự cố' : 'Kết quả xử lý'} wide>
      <textarea name="reason" required rows={2} maxLength={700} placeholder="Ghi rõ sự việc và thời điểm"
        aria-describedby={cancel ? 'cancel-reason-hint' : undefined} />
      {cancel && <small id="cancel-reason-hint" className="muted">Gia sư sẽ thấy lý do hủy này.</small>}
    </Field>
    <Field label="Ghi chú nội bộ của CLB" wide><textarea name="internalNote" rows={2} maxLength={700} placeholder="Chỉ thành viên CLB xem được" /></Field>
    {children}
    <ImageField />
    <div className="wide case-check">
      <label className="check">
        <input key={[caseId, target, cause, action, already].join(':')} type="checkbox" name="flagged"
          disabled={!canFlag} defaultChecked={already} aria-describedby="flag-help" />
        CLB đã xác minh và xác nhận gia sư cần lưu ý
      </label>
      <small id="flag-help">{already ? 'Sự cố này đã có trong mục Cần lưu ý. CLB chỉ tính một lần.'
        : action === 'reported' ? 'Chọn “Kết quả xử lý” sau khi xác minh để đánh dấu gia sư.'
        : !target ? 'Chọn lần giao liên quan để xác định gia sư.'
        : canFlag ? 'Khi đánh dấu, sự cố sẽ hiển thị trong mục Cần lưu ý của CLB.'
        : cause === 'Chưa xác định' ? 'Chỉ đánh dấu khi nguyên nhân thuộc về gia sư.'
        : 'Lưu vào lịch sử, không tính là sự cố của gia sư.'}</small>
    </div>
  </>;
}

export async function incidentInput(data: FormData) {
  if (!extendedApi) return { reason: str(data, 'reason') };
  return { reason: str(data, 'reason'), source: str(data, 'source'), cause: str(data, 'cause'),
    flagged: data.has('flagged'), internalNote: str(data, 'internalNote'),
    caseId: str(data, 'caseId') || undefined, evidence: await attachment(data, 'casePhoto') };
}

export function ReportIncident({ requestId, targets, events, refresh }: {
  requestId: string; targets: Target[]; events: Incident[]; refresh: () => void;
}) {
  return <ActionDialog trigger="Ghi nhận sự cố hoặc kết quả" title="Ghi nhận sự cố"
    description="Thông tin nội bộ CLB. Lưu diễn biến không tự hủy lần giao."
    submitLabel="Lưu diễn biến" submit={async data => {
      await api('/requests/' + requestId + '/incidents', 'POST', { ...await incidentInput(data),
        action: str(data, 'action'), assignmentId: str(data, 'assignmentId') || undefined });
      refresh();
    }}><CaseFields events={events} targets={targets} cancel={false} /></ActionDialog>;
}

export function CancelFields({ events, assignment, children }: { children: ReactNode; events: Incident[]; assignment: Target }) {
  return <CaseFields events={events} targets={[assignment]} cancel>{children}</CaseFields>;
}
