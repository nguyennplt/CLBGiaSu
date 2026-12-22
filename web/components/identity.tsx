import * as Dialog from '@radix-ui/react-dialog';
import { CheckCircle2, CreditCard, GraduationCap, IdCard, ImagePlus, LockKeyhole, Maximize2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { extendedApi, documentKeys, documentLabels, todayInVietnam, type DocumentKey, type Evidence, type TutorProfile } from '../domain.ts';
import { attachment, Field, str } from './ui.tsx';
import '../styles/identity.css';

const icons = { idFront: IdCard, idBack: CreditCard, studentCard: GraduationCap };

export async function readIdentity(data: FormData) {
  const photos = await Promise.all(documentKeys.map(async key => [key, await attachment(data, key)]));
  return { studentId: str(data, 'studentId'), issuedOn: str(data, 'issuedOn'),
    issuedBy: str(data, 'issuedBy'), ...Object.fromEntries(photos) };
}

function DocumentPreview({ file, label }: { file: Evidence; label: string }) {
  return <Dialog.Root>
    <Dialog.Trigger type="button" className="document-preview" aria-label={'Xem ' + label}>
      <img alt={label} src={file.dataUrl} /><span><Maximize2 size={15} /></span>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="action-dialog-overlay" />
      <Dialog.Content className="action-dialog identity-dialog" aria-describedby={undefined}>
        <div className="dialog-header">
          <Dialog.Title className="action-dialog-title">{label}</Dialog.Title>
          <Dialog.Close className="icon-button" aria-label="Đóng ảnh"><X size={19} /></Dialog.Close>
        </div>
        <img src={file.dataUrl} alt={label} />
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function DocumentSlot({ kind, profile, editing }: { kind: DocumentKey; profile?: TutorProfile; editing: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<Evidence>();
  const [error, setError] = useState('');
  const label = documentLabels[kind];
  const Icon = icons[kind];
  const original = profile?.[kind];
  const requested = !!profile?.requestedDocuments?.includes(kind);
  const mutable = editing && (!original || requested || profile?.status === 'rejected');
  const photo = selected ?? original;
  return <div className={'document-slot' + (requested && !selected ? ' needs-photo' : '')}>
    <div className="document-title"><Icon size={18} />{label}</div>
    {photo ? <DocumentPreview file={photo} label={label} /> : !mutable && <small>Chưa có ảnh</small>}
    {mutable ? <div className="document-controls">
      <label className={photo ? 'document-link' : 'document-empty'}>
        <ImagePlus size={photo ? 16 : 23} />
        {selected ? 'Đổi ảnh' : requested ? 'Tải lại ảnh' : photo ? 'Thay ảnh' : 'Tải ảnh lên'}
        <input ref={input} type="file" className="sr-only" name={kind} aria-label={label}
          accept="image/png,image/jpeg,image/webp" required={extendedApi && (!original || requested)}
          onChange={async event => {
            const element = event.currentTarget;
            const file = element.files?.[0];
            setError(''); setSelected(undefined);
            if (!file) return;
            try {
              if (!['image/png','image/jpeg','image/webp'].includes(file.type)) throw new Error('Chọn ảnh JPG, PNG hoặc WebP.');
              if (!file.size) throw new Error('Ảnh trống. Hãy chọn ảnh khác.');
              const next = await attachment(new FormData(element.form!), kind);
              if (file === element.files?.[0]) setSelected(next);
            } catch (failure) {
              element.value = '';
              setError((failure as Error).message);
            }
          }} />
      </label>
      {selected && <button type="button" className="document-remove" onClick={() => {
        if (input.current) input.current.value = '';
        setSelected(undefined);
      }}>Gỡ ảnh</button>}
      {requested && !selected && <small>Cần bổ sung</small>}
    </div> : editing && <small className="document-kept"><CheckCircle2 size={15} /> Giữ ảnh đã nộp</small>}
    {error && <small role="alert">{error}</small>}
  </div>;
}

export function Identity({ profile, editing = false }: { profile?: TutorProfile; editing?: boolean }) {
  return <div className="wide student-identity">
    <div className="identity-header">
      <h3><GraduationCap size={22} /> Xác minh sinh viên HCMUE</h3>
      {profile?.studentVerified ? <span className="document-kept"><CheckCircle2 size={16} /> Đã đối chiếu</span>
        : <span className="staff-only-badge"><LockKeyhole size={13} /> Chỉ gia sư và CLB</span>}
    </div>
    {editing ? <div className="identity-data">
      <Field label="Mã số sinh viên (MSSV)"><input name="studentId" required={extendedApi} maxLength={32} placeholder="Nhập mã trên thẻ sinh viên" defaultValue={profile?.studentId} /></Field>
      <Field label="Ngày cấp Căn cước"><input name="issuedOn" type="date" required={extendedApi} max={todayInVietnam()} defaultValue={profile?.issuedOn} /></Field>
      <Field label="Nơi cấp Căn cước"><input name="issuedBy" required={extendedApi} maxLength={180} placeholder="Ghi theo thông tin trên Căn cước" defaultValue={profile?.issuedBy} /></Field>
    </div> : <dl className="identity-data">
      <div><dt>Mã số sinh viên</dt><dd>{profile?.studentId || 'Chưa bổ sung'}</dd></div>
      <div><dt>Ngày cấp Căn cước</dt><dd>{profile?.issuedOn?.split('-').reverse().join('/') || 'Chưa bổ sung'}</dd></div>
      <div><dt>Nơi cấp Căn cước</dt><dd>{profile?.issuedBy || 'Chưa bổ sung'}</dd></div>
    </dl>}
    {editing && <p className="identity-instruction">Cần đủ 3 ảnh rõ nét, không mất góc. Mỗi ảnh tối đa 512 KB, định dạng JPG, PNG hoặc WebP.</p>}
    <div className="identity-photos">{documentKeys.map(key =>
      <DocumentSlot key={key} kind={key} profile={profile} editing={editing} />)}</div>
  </div>;
}

export function DocumentRequests() {
  return <fieldset className="wide document-requests">
    <legend>Giấy tờ cần tải lại</legend>
    <p>Chọn từng ảnh cần bổ sung. Những ảnh còn lại sẽ được giữ nguyên.</p>
    <div>{documentKeys.map(key => <label className="check" key={key}>
      <input type="checkbox" name="requestedDocuments" value={key} />{documentLabels[key]}
    </label>)}</div>
  </fieldset>;
}
