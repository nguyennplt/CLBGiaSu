import { AlertCircle, ArrowRight, CheckCircle2, Clock, FileCheck2, Upload, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Action, api, attachment, Empty, EvidenceImage, Field, Form, Load, PageHead, Panel, Pill, showDate, str, useResource } from '../components/ui.tsx';
import { Back } from './requests.tsx';
import type { TutorProfile } from '../../shared/domain.ts';

function Summary({ profile }: { profile: TutorProfile }) {
  return <><dl className="data-grid info-grid">
    <div className="info-tile"><dt>Môn có thể dạy</dt><dd>{profile.subjects}</dd></div>
    <div className="info-tile"><dt>Trình độ</dt><dd>{profile.qualifications}</dd></div>
    <div className="info-tile wide"><dt>Kinh nghiệm</dt><dd>{profile.experience}</dd></div>
    <div className="info-tile wide"><dt>Minh chứng</dt><dd>{profile.evidenceNote || 'Ảnh đính kèm'}</dd></div>
    {profile.reviewedBy && <div className="info-tile"><dt>Người và ngày xét</dt><dd>{profile.reviewedBy} · {showDate(profile.reviewedAt)}</dd></div>}
    {profile.reason && <div className="info-tile wide"><dt>Phản hồi của CLB</dt><dd>{profile.reason}</dd></div>}
    {profile.status === 'changes' && <div className="info-tile wide">
      <dt>Nộp bổ sung minh chứng</dt>
      <dd>{profile.requireEvidence
        ? (profile.evidenceRequestNote ? `Có yêu cầu · ${profile.evidenceRequestNote}` : 'Có yêu cầu nộp bổ sung minh chứng')
        : 'Không yêu cầu nộp thêm minh chứng (chỉ cập nhật thông tin)'}</dd>
    </div>}
  </dl><EvidenceImage file={profile.evidence} /></>;
}

function ProfileStatusBanner({ profile }: { profile: TutorProfile }) {
  if (profile.status === 'approved') {
    return <div className="notice success status-callout" role="status">
      <CheckCircle2 size={18} aria-hidden="true" />
      <span>Hồ sơ đã được CLB duyệt. Bạn có thể ứng tuyển các lớp đang tuyển ngay bây giờ.</span>
    </div>;
  }
  if (profile.status === 'pending') {
    return <div className="notice status-callout" role="status">
      <Clock size={18} aria-hidden="true" />
      <span>Hồ sơ đang chờ Ban điều phối CLB kiểm tra và phê duyệt.</span>
    </div>;
  }
  if (profile.status === 'changes') {
    return <div className="notice warn status-callout status-callout-stack" role="alert">
      <AlertCircle size={20} aria-hidden="true" />
      <div className="status-callout-body">
        <strong>{profile.requireEvidence ? 'CLB yêu cầu bổ sung hồ sơ và minh chứng' : 'CLB yêu cầu bổ sung thông tin hồ sơ'}</strong>
        {profile.reason && <p>Phản hồi từ CLB: {profile.reason}</p>}
        {profile.requireEvidence && <p className="evidence-req-note">
          <Upload size={15} aria-hidden="true" />
          <span>{profile.evidenceRequestNote
            ? `Minh chứng cần bổ sung: ${profile.evidenceRequestNote}`
            : 'Vui lòng tải ảnh minh chứng hoặc cập nhật mô tả minh chứng bổ sung ở biểu mẫu bên dưới.'}</span>
        </p>}
      </div>
    </div>;
  }
  return <div className="notice error status-callout status-callout-stack" role="status">
    <XCircle size={18} aria-hidden="true" />
    <div className="status-callout-body">
      <strong>Hồ sơ chưa đạt yêu cầu xét duyệt.</strong>
      {profile.reason && <p>Phản hồi từ CLB: {profile.reason}</p>}
    </div>
  </div>;
}

export function MyProfile() {
  const state = useResource<TutorProfile | null>('/profile');
  const profile = state.data;
  const [previewName, setPreviewName] = useState('');
  const allowEvidenceUpload =
    !profile ||
    profile.status === 'rejected' ||
    Boolean(profile.requireEvidence);

  return <><PageHead title="Hồ sơ gia sư" description="CLB xét hồ sơ trước khi bạn có thể ứng tuyển nhận lớp."
    action={profile && <Pill value={profile.status} />} />
    <Load error={state.error} pending={profile === undefined}>
      {profile && <ProfileStatusBanner profile={profile} />}
      {profile && <Panel title="Hồ sơ đã nộp"><Summary profile={profile} /></Panel>}
      {(!profile || profile.status === 'changes' || profile.status === 'rejected') && <Panel title={profile ? (profile.requireEvidence ? 'Bổ sung hồ sơ và minh chứng' : 'Bổ sung thông tin hồ sơ') : 'Nộp hồ sơ'}>
        <Form key={profile?.updatedAt ? String(profile.updatedAt) : 'new'} label="Gửi hồ sơ xét duyệt" submit={async data => {
          const uploaded = allowEvidenceUpload ? await attachment(data, 'file') : undefined;
          await api('/profile', 'PUT', {
            subjects: str(data, 'subjects'),
            qualifications: str(data, 'qualifications'),
            experience: str(data, 'experience'),
            evidenceNote: allowEvidenceUpload ? str(data, 'evidenceNote') : (profile?.evidenceNote ?? ''),
            evidence: allowEvidenceUpload ? (uploaded ?? (profile?.requireEvidence ? undefined : profile?.evidence)) : profile?.evidence,
          });
          setPreviewName('');
          state.refresh();
        }}>
          <Field label="Môn có thể dạy"><input required name="subjects" defaultValue={profile?.subjects} /></Field>
          <Field label="Trình độ"><input required name="qualifications" defaultValue={profile?.qualifications} /></Field>
          <Field label="Kinh nghiệm" wide><textarea name="experience" required rows={3} defaultValue={profile?.experience} /></Field>
          {allowEvidenceUpload ? <div className={'wide ' + (profile?.requireEvidence ? 'evidence-upload-box' : 'evidence-fields')}>
            {profile?.requireEvidence && <div className="evidence-upload-head">
              <Upload size={17} aria-hidden="true" />
              <div>
                <strong>Minh chứng bổ sung theo yêu cầu của CLB</strong>
                <small>{profile.evidenceRequestNote || 'Tải ảnh minh chứng mới hoặc cập nhật mô tả minh chứng để CLB đối chiếu.'}</small>
              </div>
            </div>}
            <Field label={profile?.requireEvidence ? 'Mô tả minh chứng bổ sung' : 'Mô tả minh chứng'} wide>
              <textarea name="evidenceNote" rows={2} defaultValue={profile?.evidenceNote}
                placeholder={profile?.evidenceRequestNote || 'VD: Ảnh thẻ sinh viên, bảng điểm, chứng chỉ ngoại ngữ…'} />
            </Field>
            <Field label={profile?.requireEvidence ? 'Ảnh minh chứng bổ sung (tối đa 512 KB)' : 'Ảnh minh chứng (tối đa 512 KB)'} wide>
              <input type="file" name="file" accept="image/png,image/jpeg,image/webp"
                onChange={event => setPreviewName(event.target.files?.[0]?.name ?? '')} />
              {previewName && <small className="file-picked"><FileCheck2 size={14} aria-hidden="true" /> Đã chọn: {previewName}</small>}
            </Field>
          </div> : <div className="wide notice evidence-locked-note">
            <FileCheck2 size={17} aria-hidden="true" />
            <span>CLB không yêu cầu nộp thêm minh chứng cho lần bổ sung này; minh chứng bạn đã gửi trước đó sẽ được giữ nguyên.</span>
          </div>}
        </Form>
      </Panel>}
    </Load></>;
}

export function ProfileList({ open, pendingOnly, showAll }: { open: (id: string) => void; pendingOnly?: boolean; showAll?: () => void }) {
  const state = useResource<TutorProfile[]>('/profiles');
  const rows = pendingOnly ? state.data?.filter(profile => profile.status === 'pending') : state.data;
  return <><PageHead title={pendingOnly ? 'Hồ sơ chờ duyệt' : 'Hồ sơ gia sư'} description="Kiểm tra hồ sơ và minh chứng trước khi duyệt quyền ứng tuyển."
    action={pendingOnly && <button className="button secondary" onClick={showAll}>Xem tất cả hồ sơ</button>} />
    <Panel title="Danh sách hồ sơ" action={rows && <span className="count">{rows.length} hồ sơ</span>}><Load pending={state.data === undefined} error={state.error}>
      {rows?.length ? <div className="table-wrap"><table><thead><tr><th>Gia sư</th><th>Môn học</th><th>Ngày gửi</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
        <tbody>{rows.map(item => <tr key={item._id}><td><strong>{item.name}</strong></td><td>{item.subjects}</td><td className="nowrap">{showDate(item.updatedAt)}</td>
          <td><Pill value={item.status} /></td><td><button className="button text" onClick={() => open(item._id)}>Xem hồ sơ <ArrowRight size={15} aria-hidden="true" /></button></td></tr>)}</tbody></table></div>
        : <Empty>{pendingOnly ? 'Không có hồ sơ đang chờ duyệt.' : 'Chưa có hồ sơ nào được nộp.'}</Empty>}
    </Load></Panel></>;
}

export function ProfileView({ id, back }: { id: string; back: () => void }) {
  const state = useResource<TutorProfile>('/profiles/' + id);
  const profile = state.data;
  const [decision, setDecision] = useState<'changes' | 'rejected'>('changes');
  const [requireEvidence, setRequireEvidence] = useState(false);

  return <><Back run={back}>Quay lại</Back><Load pending={!profile} error={state.error}>
    {profile && <><PageHead title={profile.name} description="Hồ sơ gia sư" action={<Pill value={profile.status} />} />
      <Panel title="Thông tin và minh chứng"><Summary profile={profile} /></Panel>
      {profile.status === 'pending' && <Panel title="Quyết định xét duyệt">
        <Action run={async () => {
          await api('/profiles/' + id + '/review', 'POST', { decision: 'approved' }); state.refresh();
        }}>Duyệt hồ sơ</Action>
        <details><summary>Yêu cầu bổ sung hoặc từ chối</summary>
          <Form label="Lưu quyết định" submit={async data => {
            const selected = str(data, 'decision') as 'changes' | 'rejected';
            await api('/profiles/' + id + '/review', 'POST', {
              decision: selected,
              reason: str(data, 'reason'),
              requireEvidence: selected === 'changes' ? requireEvidence : false,
              evidenceRequestNote: selected === 'changes' && requireEvidence ? str(data, 'evidenceRequestNote') : '',
            });
            state.refresh();
          }}>
            <Field label="Quyết định">
              <select name="decision" value={decision} onChange={event => setDecision(event.target.value as 'changes' | 'rejected')}>
                <option value="changes">Yêu cầu bổ sung</option>
                <option value="rejected">Từ chối</option>
              </select>
            </Field>
            <Field label="Lý do" wide>
              <textarea name="reason" required rows={2} placeholder={decision === 'changes' ? 'Nêu rõ thông tin hoặc minh chứng cần gia sư bổ sung…' : 'Nêu rõ lý do từ chối hồ sơ…'} />
            </Field>
            {decision === 'changes' && <>
              <div className="wide switch-card">
                <div className="switch-copy">
                  <span id="evidence-switch-label">Cho phép gia sư nộp bổ sung minh chứng</span>
                  <small>Bật công tắc này nếu cần gia sư tải ảnh hoặc cập nhật thêm minh chứng (thẻ sinh viên, bảng điểm, chứng chỉ…).</small>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={requireEvidence}
                  aria-labelledby="evidence-switch-label"
                  className={'switch-control' + (requireEvidence ? ' on' : '')}
                  onClick={() => setRequireEvidence(value => !value)}
                >
                  <span className="switch-thumb" aria-hidden="true" />
                </button>
              </div>
              {requireEvidence && <Field label="Minh chứng cần bổ sung (tuỳ chọn)" wide>
                <input name="evidenceRequestNote" placeholder="VD: Ảnh thẻ sinh viên HCMUE mặt trước, chứng chỉ IELTS…" />
              </Field>}
            </>}
          </Form>
        </details>
      </Panel>}
    </>}
  </Load></>;
}
