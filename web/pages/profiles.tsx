import { qualifications } from '../choices.ts';
import { ChoiceField } from '../components/choice.tsx';
import { TeachingSubjects } from '../components/teaching-subjects.tsx';
import { DocumentRequests, Identity, readIdentity } from '../components/identity.tsx';
import { TutorHistory, Warning } from '../components/incidents.tsx';
import { AlertCircle, ArrowRight, CheckCircle2, Clock, FileCheck2, Upload, XCircle } from 'lucide-react';
import { useState } from 'react';
import { api, attachment, Empty, EvidenceImage, Field, Form, Load, PageHead, Panel, Pill, showDate, str, useResource } from '../components/ui.tsx';
import { Back } from './requests.tsx';
import { extendedApi, documentLabels, hasIdentity, type TutorProfile } from '../domain.ts';

function Summary({ profile }: { profile: TutorProfile }) {
  return <><Identity profile={profile} /><div className="profile-summary"><dl className="data-grid info-grid">
    <div className="info-tile"><dt>Môn có thể dạy</dt><dd>{profile.subjects}</dd></div>
    <div className="info-tile"><dt>Trình độ</dt><dd>{profile.qualifications}</dd></div>
    <div className="info-tile wide"><dt>Kinh nghiệm</dt><dd>{profile.experience}</dd></div>
    {(profile.evidenceNote || profile.evidence) && <div className="info-tile wide"><dt>Minh chứng chuyên môn</dt><dd>{profile.evidenceNote || 'Ảnh đính kèm'}</dd></div>}
    {profile.reviewedBy && <div className="info-tile"><dt>Người và ngày xét</dt><dd>{profile.reviewedBy} · {showDate(profile.reviewedAt)}</dd></div>}
    {profile.reason && <div className="info-tile wide"><dt>Phản hồi của CLB</dt><dd>{profile.reason}</dd></div>}
    {!!profile.requestedDocuments?.length && <div className="info-tile wide"><dt>Giấy tờ cần bổ sung</dt>
      <dd>{profile.requestedDocuments.map(key => documentLabels[key]).join(', ')}</dd></div>}
    {profile.status === 'changes' && profile.requireEvidence && <div className="info-tile wide">
      <dt>Nộp bổ sung minh chứng</dt>
      <dd>{profile.requireEvidence
        ? (profile.evidenceRequestNote ? `Có yêu cầu · ${profile.evidenceRequestNote}` : 'Có yêu cầu nộp bổ sung minh chứng')
        : 'Không yêu cầu nộp thêm minh chứng (chỉ cập nhật thông tin)'}</dd>
    </div>}
  </dl><EvidenceImage file={profile.evidence} /></div></>;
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
        {!!profile.requestedDocuments?.length && <p>Ảnh cần tải lại: {profile.requestedDocuments.map(key => documentLabels[key]).join(', ')}</p>}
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

  return <><PageHead title="Hồ sơ gia sư" description="CLB chỉ tiếp nhận sinh viên Trường Đại học Sư phạm TP.HCM (HCMUE)."
    action={profile && <Pill value={profile.status} />} />
    <Load error={state.error} pending={profile === undefined}>
      {profile && <ProfileStatusBanner profile={profile} />}
      {profile && profile.status !== 'changes' && profile.status !== 'rejected' && <Panel title="Hồ sơ đã nộp"><Summary profile={profile} /></Panel>}
      {(!profile || profile.status === 'changes' || profile.status === 'rejected') && <Panel title={profile ? (profile.requireEvidence ? 'Bổ sung hồ sơ và minh chứng' : 'Bổ sung thông tin hồ sơ') : 'Nộp hồ sơ'}>
        <Form key={profile?.updatedAt ? String(profile.updatedAt) : 'new'} label="Gửi hồ sơ xét duyệt" submit={async data => {
          const uploaded = allowEvidenceUpload ? await attachment(data, 'file') : undefined;
          await api('/profile', 'PUT', {
            ...(extendedApi ? await readIdentity(data) : {}),
            subjects: str(data, 'subjects'),
            qualifications: str(data, 'qualifications'),
            experience: str(data, 'experience'),
            evidenceNote: allowEvidenceUpload ? str(data, 'evidenceNote') : (profile?.evidenceNote ?? ''),
            evidence: uploaded,
          });
          setPreviewName('');
          state.refresh();
        }}>
          {extendedApi ? <Identity profile={profile ?? undefined} editing /> : allowEvidenceUpload &&
            <details className="wide">
              <summary>Xem trước phần xác minh sinh viên HCMUE</summary>
              <p className="notice warn">Máy chủ chưa hỗ trợ lưu giấy tờ. Chỉ dùng ảnh mẫu để xem thử.</p>
              <Identity editing />
            </details>}
          <h3 className="wide teaching-heading">Thông tin giảng dạy</h3>
          <TeachingSubjects initial={profile?.subjects} />
          <ChoiceField label="Trình độ" name="qualifications" placeholder="Chọn năm học" options={qualifications}
            required maxLength={300} defaultValue={profile?.qualifications} />
          <Field label="Kinh nghiệm" wide><textarea name="experience" required rows={3} defaultValue={profile?.experience} /></Field>
          {allowEvidenceUpload ? <details className="wide" open={!profile || !!profile.requireEvidence}>
            <summary>Minh chứng chuyên môn{!profile?.requireEvidence && (extendedApi || profile ? ' (không bắt buộc)' : ' (cần tải ảnh)')}</summary>
            {profile?.evidence && <EvidenceImage file={profile.evidence} />}
            <div className={'wide ' + (profile?.requireEvidence ? 'evidence-upload-box' : 'evidence-fields')}>
            {profile?.requireEvidence && <div className="evidence-upload-head">
              <Upload size={17} aria-hidden="true" />
              <div>
                <strong>Minh chứng bổ sung theo yêu cầu của CLB</strong>
                <small>{profile.evidenceRequestNote || 'Tải ảnh minh chứng mới hoặc cập nhật mô tả minh chứng để CLB đối chiếu.'}</small>
              </div>
            </div>}
            <Field label={profile?.requireEvidence ? 'Mô tả minh chứng bổ sung' : 'Mô tả minh chứng'} wide>
              <textarea name="evidenceNote" rows={2} defaultValue={profile?.evidenceNote}
                placeholder={profile?.evidenceRequestNote || 'Ví dụ: Bảng điểm, chứng chỉ ngoại ngữ…'} />
            </Field>
            <Field label={profile?.requireEvidence ? 'Ảnh minh chứng bổ sung (tối đa 512 KB)' : 'Ảnh minh chứng (tối đa 512 KB)'} wide>
              <input type="file" name="file" required={!extendedApi && !profile} accept="image/png,image/jpeg,image/webp"
                onChange={event => setPreviewName(event.target.files?.[0]?.name ?? '')} />
              {previewName && <small className="file-picked"><FileCheck2 size={14} aria-hidden="true" /> Đã chọn: {previewName}</small>}
            </Field>
          </div></details> : <div className="wide notice evidence-locked-note">
            <FileCheck2 size={17} aria-hidden="true" />
            <span>CLB không yêu cầu nộp thêm minh chứng chuyên môn. Minh chứng cũ được giữ nguyên.</span>
          </div>}
        </Form>
      </Panel>}
    </Load></>;
}

export function ProfileList({ open, pendingOnly, showAll, flaggedOnly, setFlaggedOnly }: {
  open: (id: string, alertsOnly?: boolean) => void; pendingOnly?: boolean; showAll?: () => void;
  flaggedOnly: boolean; setFlaggedOnly: (value: boolean) => void;
}) {
  const state = useResource<Array<TutorProfile & { warningCount?: number }>>('/profiles');
  const profiles = (state.data ?? []).filter(profile => !pendingOnly || profile.status === 'pending');
  const flagged = profiles.filter(profile => (profile.warningCount ?? 0) > 0);
  const rows = flaggedOnly ? flagged : profiles;
  return <><PageHead title={pendingOnly ? 'Hồ sơ chờ duyệt' : 'Hồ sơ gia sư'} description="Kiểm tra hồ sơ và minh chứng trước khi duyệt quyền ứng tuyển."
    action={pendingOnly && <button className="button secondary" onClick={showAll}>Xem tất cả hồ sơ</button>} />
    <Panel title="Danh sách hồ sơ"><Load pending={state.data === undefined} error={state.error}>
      <div className="case-filters">
        <button className="button secondary" aria-pressed={!flaggedOnly} onClick={() => setFlaggedOnly(false)}>Tất cả · {profiles.length}</button>
        {(extendedApi || profiles.some(item => item.warningCount != null)) && <button className="case-badge" aria-pressed={flaggedOnly} onClick={() => setFlaggedOnly(true)}>Cần lưu ý · {flagged.length}</button>}
      </div>
      {rows.length ? <div className="table-wrap"><table><thead><tr><th>Gia sư</th><th>Môn học</th><th>Ngày gửi</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
        <tbody>{rows.map(item => <tr key={item._id}><td><div className="case-identity">
          <strong>{item.name}</strong><Warning count={item.warningCount ?? 0} onClick={() => open(item._id, true)} />
        </div>{item.studentId && <small className="code-inline">MSSV {item.studentId}</small>}</td><td>{item.subjects}</td><td className="nowrap">{showDate(item.updatedAt)}</td>
          <td><Pill value={item.status} /></td><td><button className="button text" onClick={() => open(item._id)}>Xem hồ sơ <ArrowRight size={15} aria-hidden="true" /></button></td></tr>)}</tbody></table></div>
        : <Empty>{flaggedOnly ? 'Không có gia sư cần lưu ý.' : pendingOnly ? 'Không có hồ sơ đang chờ duyệt.' : 'Chưa có hồ sơ nào được nộp.'}</Empty>}
    </Load></Panel></>;
}

export function ProfileView({ id, back, alertsOnly, openAssignment }: { id: string; back: () => void; alertsOnly: boolean; openAssignment: (id: string) => void }) {
  const state = useResource<TutorProfile>('/profiles/' + id);
  const profile = state.data;
  const [decision, setDecision] = useState<'changes' | 'rejected'>('changes');
  const [requireEvidence, setRequireEvidence] = useState(false);

  return <><Back run={back}>Quay lại</Back><Load pending={!profile} error={state.error}>
    {profile && <><PageHead title={profile.name} description="Hồ sơ gia sư" action={<Pill value={profile.status} />} />
      <Panel title="Thông tin và minh chứng"><Summary profile={profile} /></Panel>
      {profile.status === 'pending' && <Panel title="Quyết định xét duyệt">
        {!extendedApi || hasIdentity(profile) ? <Form label="Duyệt hồ sơ" submit={async () => {
          await api('/profiles/' + id + '/review', 'POST', { decision: 'approved', studentVerified: extendedApi || undefined });
          state.refresh();
        }}>
          {extendedApi && <label className="wide check verify-hcmue"><input type="checkbox" required name="studentVerified" />
            Đã đối chiếu Căn cước, MSSV và thẻ sinh viên, xác nhận gia sư là sinh viên HCMUE.
          </label>}
        </Form> : <p className="notice warn">Chưa đủ thông tin xác minh sinh viên HCMUE. Hãy yêu cầu gia sư bổ sung trước khi duyệt.</p>}
        <details><summary>Yêu cầu bổ sung hoặc từ chối</summary>
          <Form label="Lưu quyết định" submit={async data => {
            const selected = str(data, 'decision') as 'changes' | 'rejected';
            await api('/profiles/' + id + '/review', 'POST', {
              decision: selected,
              requestedDocuments: !extendedApi ? undefined : selected === 'changes' ? data.getAll('requestedDocuments') : [],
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
              {extendedApi && <DocumentRequests />}
              <div className="wide switch-card">
                <div className="switch-copy">
                  <span id="evidence-switch-label">Cho phép gia sư nộp bổ sung minh chứng</span>
                  <small>Dùng cho minh chứng chuyên môn như bảng điểm, chứng chỉ ngoại ngữ.</small>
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
                <input name="evidenceRequestNote" placeholder="Ví dụ: Chứng chỉ IELTS…" />
              </Field>}
            </>}
          </Form>
        </details>
      </Panel>}
      <TutorHistory id={id} tutorName={profile.name} alertsOnly={alertsOnly} openAssignment={openAssignment} />
    </>}
  </Load></>;
}
