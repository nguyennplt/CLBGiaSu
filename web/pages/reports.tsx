import { ArrowLeftRight, ClipboardList, Download, TrendingDown, Wallet } from 'lucide-react';
import { useState } from 'react';
import type { Assignment, Receipt } from '../../shared/domain.ts';
import { api, Empty, Field, Form, Load, number, PageHead, Panel, Pill, showDate, statusLabel, str, useResource, vnd } from '../components/ui.tsx';

export function Finance() {
  const state = useResource<Receipt[]>('/receipts');
  const assignments = useResource<Assignment[]>('/assignments');
  return <><PageHead title="Khoản thu chưa khớp" description="Ghi khoản đã nhận qua ngân hàng và đối chiếu khi có đủ căn cứ." />
    <Panel title="Ghi nhận khoản thực nhận"><Form label="Lưu khoản thu" submit={async data => {
      await api('/receipts', 'POST', { reference: str(data, 'reference'), amount: number(data, 'amount'), paidOn: str(data, 'paidOn'), note: str(data, 'note') }); state.refresh();
    }}><Field label="Mã tham chiếu"><input name="reference" required /></Field><Field label="Số tiền thực nhận (đồng)"><input name="amount" type="number" min="1" required /></Field>
      <Field label="Ngày nhận"><input name="paidOn" type="date" required /></Field><Field label="Thông tin đối soát"><input name="note" /></Field></Form></Panel>
    <Panel title="Sổ khoản thu" action={state.data && <span className="count">{state.data.length} khoản</span>}><Load error={state.error ?? assignments.error} pending={!state.data || !assignments.data}>
      {state.data?.length ? <ul className="plain-list">{state.data.map(item => <li className="entry" key={item._id}>
        <div className="row"><div><strong className="tabular">{item.reference} · {vnd(item.amount)}</strong><small>{showDate(item.paidOn)} · {item.note || 'Không có ghi chú'}</small></div>
          <Pill value={item.assignmentId ? 'approved' : 'pending'} label={item.assignmentId ? 'Đã gắn lần giao' : 'Chưa khớp'} /></div>
        {!item.assignmentId && !!assignments.data?.length && <details><summary>Gắn với lần giao</summary><Form label="Lưu đối chiếu" submit={async data => {
          await api('/receipts/' + item._id + '/link', 'POST', { assignmentId: str(data, 'assignmentId'), note: str(data, 'note') }); state.refresh();
        }}><Field label="Lần giao"><select name="assignmentId" required>{assignments.data.map(assignment => <option key={assignment._id} value={assignment._id}>
          {assignment.requestCode} · {assignment.tutorName} · {assignment.active ? statusLabel(assignment.paymentStatus) : 'Đã hủy'}</option>)}</select></Field>
          <Field label="Căn cứ đối chiếu"><input name="note" required /></Field></Form></details>}
      </li>)}</ul> : <Empty>Chưa ghi khoản thực nhận qua ngân hàng.</Empty>}
    </Load></Panel></>;
}

interface Report { totals: { received: number; disbursed: number; requests: number; tutors: number; assignments: number }; orders: Count[]; people: Count[] }
interface Count { status: string; count: number }

function Counts({ rows }: { rows: Count[] }) {
  if (!rows.length) return <Empty>Không có dữ liệu phù hợp.</Empty>;
  const max = Math.max(...rows.map(item => item.count), 1);
  return <ul className="volume-list">{rows.map(item => <li key={item.status}>
    <div className="row"><span>{statusLabel(item.status)}</span><strong className="tabular">{item.count}</strong></div>
    <progress max={max} value={item.count} aria-label={statusLabel(item.status)} />
  </li>)}</ul>;
}

export function Reports() {
  const [query, setQuery] = useState('');
  const state = useResource<Report>('/reports' + query);
  const totals = state.data?.totals;
  return <><PageHead title="Báo cáo thống kê" description="Đối chiếu thu, hoàn phí và hoạt động điều phối của CLB."
    action={totals && <a className="button primary" href={'/api/reports.xlsx' + query}><Download size={16} aria-hidden="true" /> Xuất Excel</a>} />
    <Panel><form className="filters" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const params = new URLSearchParams();
      for (const name of ['from', 'to']) if (str(data, name)) params.set(name, str(data, name));
      setQuery(params.size ? '?' + params : '');
    }}><Field label="Từ ngày"><input name="from" type="date" /></Field><Field label="Đến ngày"><input name="to" type="date" /></Field>
      <div className="filter-actions"><button className="button secondary">Áp dụng</button><button type="reset" className="button text" onClick={() => setQuery('')}>Toàn bộ</button></div>
    </form></Panel>
    <Load error={state.error} pending={!totals}>{totals && <><div className="stats">
      <div className="stat stat-primary"><span className="metric-icon blue" aria-hidden="true"><Wallet size={18} /></span><span>Thực thu</span><strong className="tabular">{vnd(totals.received)}</strong></div>
      <div className="stat"><span className="metric-icon rose" aria-hidden="true"><TrendingDown size={18} /></span><span>Thực chi hoàn</span><strong className="tabular">{vnd(totals.disbursed)}</strong></div>
      <div className="stat"><span className="metric-icon amber" aria-hidden="true"><ClipboardList size={18} /></span><span>Đơn tạo trong kỳ</span><strong className="tabular">{totals.requests}</strong></div>
      <div className="stat"><span className="metric-icon emerald" aria-hidden="true"><ArrowLeftRight size={18} /></span><span>Lần giao trong kỳ</span><strong className="tabular">{totals.assignments}</strong></div>
    </div><div className="columns"><Panel title="Đơn theo trạng thái"><Counts rows={state.data?.orders ?? []} /></Panel>
      <Panel title="Hồ sơ gia sư hiện có"><Counts rows={state.data?.people ?? []} /></Panel></div></>}</Load>
  </>;
}
