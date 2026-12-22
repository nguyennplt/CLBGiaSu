import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { labels, type Evidence } from '../../shared/domain.ts';

export async function api<T>(route: string, method = 'GET', body?: object): Promise<T> {
  const writes = method !== 'GET';
  const response = await fetch('/api' + route, {
    method,
    headers: writes ? { 'Content-Type': 'application/json' } : undefined,
    body: writes ? JSON.stringify(body ?? {}) : undefined,
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json();
  if (!response.ok) {
    const fields = data.fields as { field: string; message: string }[] | undefined;
    const summary = fields?.map(item => `${fieldNames[item.field] ?? item.field} ${item.message}`.trim()).join(' ');
    throw new ApiError(summary || data.error || 'Không thể tải dữ liệu.', response.status);
  }
  return data as T;
}

const fieldNames: Record<string, string> = {
  email: 'Email.', phone: 'Số điện thoại.', password: 'Mật khẩu.', name: 'Họ tên.', parentName: 'Tên phụ huynh.',
  parentPhone: 'Số điện thoại phụ huynh.', monthlySalary: 'Lương tháng.', feeRate: 'Tỷ lệ phí.', reference: 'Mã tham chiếu.',
  studentId: 'MSSV.', issuedOn: 'Ngày cấp Căn cước.', issuedBy: 'Nơi cấp Căn cước.',
  idFront: 'Căn cước mặt trước.', idBack: 'Căn cước mặt sau.', studentCard: 'Thẻ sinh viên HCMUE.',
  amount: 'Số tiền.', evidence: 'Minh chứng.', reason: 'Lý do.',
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function useResource<T>(path: string, refreshOnFocus = false) {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!refreshOnFocus) return;
    const reload = () => setVersion(value => value + 1);
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [refreshOnFocus]);
  const [state, setState] = useState<{ data?: T; error?: string; path: string }>({ path });
  useEffect(() => {
    let current = true;
    api<T>(path).then(data => { if (current) setState({ data, path }); })
      .catch(error => { if (current) setState({ error: error.message, path }); });
    return () => { current = false; };
  }, [path, version]);
  return { ...(state.path === path ? state : { data: undefined, error: undefined }), refresh: () => setVersion(value => value + 1) };
}

export const vnd = (value?: number) => value == null ? '—' : new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
export const showDate = (date?: Date | string) => date ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(date)) : '—';
export const statusLabel = (status: string) => labels[status as keyof typeof labels] ?? status;
export const number = (data: FormData, key: string) => data.get(key) === '' || data.get(key) == null ? undefined : Number(data.get(key));
export const str = (data: FormData, key: string) => String(data.get(key) ?? '').trim();

export async function attachment(data: FormData, key: string): Promise<Evidence | undefined> {
  const file = data.get(key);
  if (!(file instanceof File) || !file.size) return;
  if (file.size > 512 * 1024) throw new Error('Ảnh minh chứng tối đa 512 KB.');
  return { name: file.name, dataUrl: await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
    reader.readAsDataURL(file);
  }) };
}

export function Pill({ value, label }: { value: string; label?: string }) {
  return <span className={'pill ' + value}><span aria-hidden="true" />{label ?? statusLabel(value)}</span>;
}

export function PageHead({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <header className="page-head"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</header>;
}

export function Panel({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return <section className="panel">{title && <header className="panel-head"><h2>{title}</h2>{action}</header>}{children}</section>;
}

export function Load({ error, children, pending }: { error?: string; children: ReactNode; pending?: boolean }) {
  if (error) return <p className="notice error" role="alert">{error}</p>;
  if (pending) return <p className="empty" role="status">Đang tải…</p>;
  return children;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

export function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={wide ? 'field wide' : 'field'}><span>{label}</span>{children}</label>;
}

export function Form({ children, label, submit, className = '', secondaryAction }: {
  children: ReactNode; label: string; submit: (data: FormData) => Promise<void>; className?: string; secondaryAction?: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const errorId = useId();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true); setError(''); setDone(false);
    try { await submit(data); setDone(true); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Có lỗi khi lưu.'); }
    finally { setPending(false); }
  }
  return <form className={'fields ' + className} onSubmit={onSubmit} aria-describedby={error ? errorId : undefined}>
    {children}<div className="form-actions">{secondaryAction}
      <button className="button primary" disabled={pending} type="submit">{pending ? 'Đang xử lý…' : label}</button>
      {error && <p className="notice error" id={errorId} role="alert">{error}</p>}
      {done && <p className="notice success" role="status">Đã lưu.</p>}</div>
  </form>;
}

export function Action({ children, run, quiet = false }: { children: ReactNode; run: () => Promise<void>; quiet?: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  async function perform() {
    setPending(true); setError(''); setDone(false);
    try { await run(); setDone(true); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Có lỗi khi xử lý.'); }
    finally { setPending(false); }
  }
  return <div className="inline-action"><button className={'button ' + (quiet ? 'secondary' : 'primary')} type="button" disabled={pending} onClick={perform}>{pending ? 'Đang xử lý…' : children}</button>
    {error && <p className="notice error" role="alert">{error}</p>}{done && <p className="sr-only" role="status">Đã xử lý.</p>}</div>;
}

export function EvidenceImage({ file }: { file?: Evidence }) {
  return file && <a className="evidence" href={file.dataUrl} download={file.name}><img alt="Ảnh minh chứng" src={file.dataUrl} /><span>Tải ảnh minh chứng</span></a>;
}
