import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { documentLabels } from './domain.ts';
import type { Application, AssignmentSummary, StaffOverviewData, TutorProfile, User } from './domain.ts';
import { AssignmentList, AssignmentView } from './pages/assignments.tsx';
import { MyProfile, ProfileList, ProfileView } from './pages/profiles.tsx';
import { Finance, Reports } from './pages/reports.tsx';
import { Applications, Back, PublicRequestView, RequestList, RequestTable, RequestView } from './pages/requests.tsx';
import { Action, api, ApiError, Field, Form, Load, PageHead, Panel, Pill, str, useResource } from './components/ui.tsx';
import { AlertCircle, ArrowLeftRight, ArrowRight, ArrowUpRight, BarChart3, BookOpen, Bookmark, CheckCircle2, ClipboardList,
  Clock, FileUser, LayoutDashboard, LogOut, Plus, Send, ShieldCheck, Wallet } from 'lucide-react';
import { GuestFooter, GuestHeader, Mark, useSavedCount } from './components/club.tsx';
import { Catalog } from './pages/catalog.tsx';
import campus from './assets/campus.webp';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import './styles/style.css';
import './styles/catalog.css';

type Page = 'saved' | 'overview' | 'requests' | 'profiles' | 'profile' | 'assignments' | 'applications' | 'finance' | 'reports';
type View = Page | 'request-view' | 'profile-view' | 'assignment-view';
type Context = 'new' | 'pending' | 'reviewing' | 'recruiting' | 'assigned';
interface Screen { view: View; id?: string; context?: Context; quickFilter?: boolean; alertsOnly?: boolean; candidateFilter?: string }

const menu = {
  staff: [ ['overview', 'Tổng quan', LayoutDashboard], ['requests', 'Đơn tìm gia sư', ClipboardList], ['profiles', 'Hồ sơ gia sư', FileUser],
    ['assignments', 'Giao lớp và đối soát', ArrowLeftRight], ['finance', 'Khoản thu chưa khớp', Wallet], ['reports', 'Báo cáo thống kê', BarChart3] ],
  tutor: [ ['overview', 'Tổng quan', LayoutDashboard], ['requests', 'Lớp đang tuyển', BookOpen], ['saved', 'Lớp đã lưu', Bookmark], ['profile', 'Hồ sơ gia sư', FileUser],
    ['applications', 'Ứng tuyển của tôi', Send], ['assignments', 'Lớp được giao', ArrowLeftRight] ],
} as const;

function Auth({ register, login, back, home, forApplication }: {
  login: (user: User) => void;
  back: () => void;
  home: () => void;
  register: boolean;
  forApplication: boolean;
}) {
  const [registering, setRegistering] = useState(register);
  const [created, setCreated] = useState(false);
  return <main className="auth-shell">
    <aside className="auth-story">
      <div className="auth-story-top"><button type="button" className="home" onClick={home} title="Về trang chủ"><Mark /></button></div>
      <div className="auth-story-content">
        <h1>Gieo tri thức,<br /><span>Mở tương lai</span></h1>
        <p>Câu lạc bộ Gia sư · Trường Đại học Sư phạm TP. Hồ Chí Minh.<br />Kết nối gia sư sinh viên uy tín và theo dõi nhận lớp minh bạch.</p>
      </div>
      <img className="auth-campus" src={campus} alt="" />
    </aside>
    <section className="auth-content"><div className="auth-card">
      <Back run={back}>Quay lại xem lớp</Back>
      <div className="auth-card-head">
        <h2>{registering ? 'Đăng ký gia sư' : 'Đăng nhập'}</h2>
        <p>{registering ? 'Cung cấp email hoặc số điện thoại để tạo tài khoản.'
          : forApplication ? 'Dùng tài khoản gia sư để tiếp tục ứng tuyển lớp đã chọn.'
            : 'Đăng nhập để vào khu vực CLB hoặc gia sư.'}</p>
      </div>
      {created && <p className="notice success" role="status">Đã tạo tài khoản. Bạn có thể đăng nhập.</p>}
      <Form key={String(registering)} className="one-column" label={registering ? 'Tạo tài khoản' : 'Đăng nhập'} submit={async data => {
        const inputPassword = String(data.get('password') ?? '');
        if (registering) {
          await api('/auth/register', 'POST', { name: str(data, 'name'), email: str(data, 'email') || undefined,
            phone: str(data, 'phone') || undefined, password: inputPassword });
          setRegistering(false); setCreated(true);
        } else {
          login(await api<User>('/auth/login', 'POST', { login: str(data, 'login'), password: inputPassword }));
        }
      }}>
        {registering ? <><Field label="Họ và tên"><input autoComplete="name" name="name" required placeholder="Nguyễn Văn A" /></Field>
          <Field label="Email"><input type="email" name="email" autoComplete="email" placeholder="name@example.com" /></Field>
          <Field label="Số điện thoại"><input type="tel" name="phone" autoComplete="tel" placeholder="09xxxxxxxx" /></Field></>
          : <Field label="Tên đăng nhập, email hoặc số điện thoại"><input name="login" required autoComplete="username" placeholder="Nhập tài khoản của bạn" /></Field>}
        <Field label="Mật khẩu"><input type="password" name="password" required autoComplete={registering ? 'new-password' : 'current-password'}
          minLength={registering ? 10 : undefined} placeholder={registering ? 'Tối thiểu 10 ký tự' : 'Nhập mật khẩu'} /></Field>
      </Form>
      <p className="auth-link">{registering ? 'Đã có tài khoản?' : 'Bạn muốn nhận lớp?'} <button className="button text" onClick={() => { setRegistering(!registering); setCreated(false); }}>
        {registering ? 'Về trang đăng nhập' : 'Đăng ký gia sư'}</button></p>
    </div></section>
  </main>;
}

function StaffOverview({ open, go }: { open: (id: string, candidateFilter?: string) => void; go: (page: Page, context?: Context) => void }) {
  const state = useResource<StaffOverviewData>('/overview');
  const counts = state.data?.counts;
  return <>
    <PageHead title="Tổng quan CLB" description="Theo dõi lớp đang tuyển, hồ sơ và các khoản phí nhận lớp."
      action={<button className="button primary" onClick={() => go('requests', 'new')}><Plus size={18} /> Ghi nhận yêu cầu</button>} />
    <Load error={state.error} pending={!state.data}>
      <section className="overview-counts" aria-label="Số liệu điều hành">
        <button className="overview-metric metric-primary" onClick={() => go('requests', 'recruiting')}>
          <span className="metric-icon blue" aria-hidden="true"><BookOpen size={20} /></span>
          <span className="metric-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
          <span className="metric-label">Đơn đang tuyển</span>
          <strong>{counts?.recruiting}</strong>
        </button>
        <button className="overview-metric" onClick={() => go('requests', 'assigned')}>
          <span className="metric-icon emerald" aria-hidden="true"><CheckCircle2 size={20} /></span>
          <span className="metric-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
          <span className="metric-label">Đơn đã giao</span>
          <strong>{counts?.assigned}</strong>
        </button>
        <button className="overview-metric" onClick={() => go('profiles', 'pending')}>
          <span className="metric-icon amber" aria-hidden="true"><FileUser size={20} /></span>
          <span className="metric-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
          <span className="metric-label">Hồ sơ chờ duyệt</span>
          <strong>{counts?.pendingProfiles}</strong>
        </button>
        <button className="overview-metric" onClick={() => go('assignments', 'reviewing')}>
          <span className="metric-icon rose" aria-hidden="true"><Clock size={20} /></span>
          <span className="metric-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
          <span className="metric-label">Phí chờ đối soát</span>
          <strong>{counts?.reviewingPayments}</strong>
        </button>
      </section>
      <Panel title="Đơn gần đây" action={<button className="button text" onClick={() => go('requests')}>Xem tất cả <ArrowRight size={16} /></button>}>
        <RequestTable requests={state.data?.recentRequests ?? []} open={open} />
      </Panel>
    </Load>
  </>;
}

function TutorOverview({ user, go }: { user: User; go: (page: Page) => void }) {
  const profile = useResource<TutorProfile | null>('/profile?summary=1');
  const applications = useResource<Application[]>('/applications');
  const assignments = useResource<AssignmentSummary[]>('/assignments');
  const savedCount = useSavedCount();
  const activeAssignments = (assignments.data ?? []).filter(item => item.active).length;

  return <>
    <section className="tutor-hero">
      <div className="tutor-hero-copy">
        <h1>{'Xin chào, ' + user.name}</h1>
        <p>Tìm lớp mới phù hợp chuyên môn, theo dõi ứng tuyển và quản lý lớp được giao.</p>
      </div>
      <div className="tutor-hero-action">
        {profile.data && <Pill value={profile.data.status} />}
        <button className="button primary" onClick={() => go('requests')}><BookOpen size={18} /> Tìm lớp ngay</button>
      </div>
      <img className="tutor-hero-campus" src={campus} alt="" />
    </section>

    {profile.data?.status === 'changes' && <section className="notice warn profile-alert-banner" role="alert">
      <AlertCircle size={20} aria-hidden="true" />
      <div className="profile-alert-body">
        <strong>{profile.data.requireEvidence ? 'CLB yêu cầu bổ sung hồ sơ và minh chứng' : 'CLB yêu cầu bổ sung thông tin hồ sơ'}</strong>
        {profile.data.reason && <p>Nội dung yêu cầu: {profile.data.reason}</p>}
        {!!profile.data.requestedDocuments?.length && <p>Ảnh cần tải lại: {profile.data.requestedDocuments.map(key => documentLabels[key]).join(', ')}</p>}
        {profile.data.requireEvidence && <p className="evidence-req-note">
          {profile.data.evidenceRequestNote ? `Minh chứng cần bổ sung: ${profile.data.evidenceRequestNote}` : 'CLB đã mở mục tải ảnh minh chứng bổ sung trong Hồ sơ gia sư.'}
        </p>}
      </div>
      <button className="button primary" onClick={() => go('profile')}>Bổ sung ngay <ArrowRight size={16} aria-hidden="true" /></button>
    </section>}

    <section className="overview-counts tutor-stats" aria-label="Tóm tắt hoạt động gia sư">
      <button className="overview-metric metric-primary" onClick={() => go('profile')}>
        <span className="metric-icon blue" aria-hidden="true"><ShieldCheck size={20} /></span>
        <span className="metric-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
        <span className="metric-label">Trạng thái hồ sơ</span>
        <div className="metric-pill">
          {profile.data ? <Pill value={profile.data.status} /> : <span className="muted">Chưa nộp</span>}
        </div>
      </button>
      <button className="overview-metric" onClick={() => go('applications')}>
        <span className="metric-icon amber" aria-hidden="true"><Send size={20} /></span>
        <span className="metric-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
        <span className="metric-label">Ứng tuyển của tôi</span>
        <strong>{applications.data ? applications.data.length : '—'}</strong>
      </button>
      <button className="overview-metric" onClick={() => go('assignments')}>
        <span className="metric-icon emerald" aria-hidden="true"><ArrowLeftRight size={20} /></span>
        <span className="metric-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
        <span className="metric-label">Lớp đang nhận</span>
        <strong>{assignments.data ? activeAssignments : '—'}</strong>
      </button>
      <button className="overview-metric" onClick={() => go('saved')}>
        <span className="metric-icon violet" aria-hidden="true"><Bookmark size={20} /></span>
        <span className="metric-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
        <span className="metric-label">Lớp đã lưu</span>
        <strong>{savedCount}</strong>
      </button>
    </section>

    <section className="panel">
      <header className="panel-head"><h2>Lối tắt nhanh</h2></header>
      <div className="choices tutor-home">
        <button onClick={() => go('requests')}>
          <span className="choice-icon blue" aria-hidden="true"><BookOpen size={20} /></span>
          <span className="choice-text">Lớp đang tuyển<small>Tìm lớp theo môn học, khối lớp và khu vực</small></span>
          <ArrowRight size={18} className="choice-arrow" aria-hidden="true" />
        </button>
        <button onClick={() => go('profile')}>
          <span className="choice-icon emerald" aria-hidden="true"><FileUser size={20} /></span>
          <span className="choice-text">Hồ sơ gia sư<small>Xem kết quả xét duyệt và cập nhật minh chứng</small></span>
          <ArrowRight size={18} className="choice-arrow" aria-hidden="true" />
        </button>
        <button onClick={() => go('assignments')}>
          <span className="choice-icon amber" aria-hidden="true"><ArrowLeftRight size={20} /></span>
          <span className="choice-text">Lớp được giao<small>Xem phí nhận lớp, khai báo chuyển khoản và bàn giao</small></span>
          <ArrowRight size={18} className="choice-arrow" aria-hidden="true" />
        </button>
      </div>
    </section>
  </>;
}

function Workspace({ user, logout, initialRequestId }: {
  user: User;
  logout: () => void;
  initialRequestId?: string;
}) {
  const savedCount = useSavedCount();
  const [history, setHistory] = useState<Screen[]>(() => initialRequestId
    ? [{ view: 'requests' }, { view: 'request-view', id: initialRequestId }]
    : [{ view: 'overview' }]);
  const current = history.at(-1)!;
  const section = current.view === 'request-view' ? (history.at(-2)?.view === 'saved' ? 'saved' : 'requests') : current.view === 'profile-view' ? 'profiles' : current.view === 'assignment-view' ? 'assignments' : current.view;
  const route = (view: View, id: string, candidateFilter?: string) => { setHistory(before => [...before, { view, id, candidateFilter }]); window.scrollTo(0, 0); };
  const go = (view: Page, context?: Context) => { setHistory([{ view, context }]); window.scrollTo(0, 0); };
  const back = () => { setHistory(before => before.length > 1 ? before.slice(0, -1) : [{ view: section }]); window.scrollTo(0, 0); };
  const open = (id: string, candidateFilter?: string) => route('request-view', id, candidateFilter);
  const setQuickFilter = (quickFilter: boolean) => setHistory(before => [
    ...before.slice(0, -1), { ...before.at(-1)!, quickFilter },
  ]);
  const openProfile = (id: string, alertsOnly = false, candidateFilter?: string) => {
    setHistory(before => [...before.slice(0, -1), { ...before.at(-1)!, candidateFilter },
      { view: 'profile-view', id, alertsOnly }]);
    window.scrollTo(0, 0);
  };
  const openAssignment = (id: string) => route('assignment-view', id);
  const activeTitle = menu[user.role].find(item => item[0] === section)?.[1];

  return <div className={user.role === 'staff' ? 'workspace staff-workspace' : 'workspace tutor-workspace'}>
    <a className="skip" href="#content">Chuyển đến nội dung</a>
    <aside className="sidebar">
      <div className="sidebar-brand">
        <button type="button" className="home" onClick={() => go('overview')} title="Về trang chủ"><Mark /></button>
        <span className="side-role">{user.role === 'staff' ? 'Điều hành CLB' : 'Khu vực gia sư'}</span>
      </div>
      <nav aria-label="Chức năng">{menu[user.role].map(([view, title, Icon]) => <button key={view} onClick={() => go(view)}
        className={section === view ? 'selected' : ''} aria-current={section === view ? 'page' : undefined}>
        <Icon size={19} aria-hidden="true" /><span>{title}</span>
        {view === 'saved' && savedCount > 0 && <span className="nav-badge" aria-hidden="true">{savedCount}</span>}
      </button>)}</nav>
    </aside>
    <div className="work-body"><header className="topbar">
      <span className="breadcrumb">
        <span className="breadcrumb-root">{user.role === 'staff' ? 'Điều hành' : 'Gia sư'}</span>
        <span className="breadcrumb-sep" aria-hidden="true">/</span>
        <span className="breadcrumb-current">{activeTitle}</span>
      </span>
      <div className="identity">
        <span className="avatar" aria-hidden="true">{user.name.trim().split(/\s+/).at(-1)?.charAt(0).toUpperCase()}</span>
        <div className="identity-meta">
          <strong>{user.name}</strong>
          <small>{user.role === 'staff' ? 'Ban điều phối' : 'Gia sư'}</small>
        </div>
        <Action quiet run={async () => { await api('/auth/logout', 'POST'); logout(); }}>
          <LogOut size={15} aria-hidden="true" /> Đăng xuất
        </Action>
      </div>
    </header>
    <main className="work-content" id="content" tabIndex={-1} key={`${current.view}-${current.id ?? ''}-${current.context ?? ''}`}>
      {current.view === 'overview' && (user.role === 'staff' ? <StaffOverview open={open} go={go} /> : <TutorOverview user={user} go={go} />)}
      {(current.view === 'saved' || (current.view === 'requests' && user.role === 'tutor')) &&
        <Catalog open={open} savedOnly={current.view === 'saved'} />}
      {current.view === 'requests' && user.role === 'staff' && <RequestList open={open} waitingOnly={!!current.quickFilter} setWaitingOnly={setQuickFilter} initialCreate={current.context === 'new'}
        initialStatus={current.context === 'recruiting' || current.context === 'assigned' ? current.context : ''} />}
      {current.view === 'request-view' && <RequestView candidateFilter={current.candidateFilter} user={user} id={current.id!} back={back} openAssignment={openAssignment} openProfile={openProfile} />}
      {current.view === 'profile' && <MyProfile />}
      {current.view === 'profiles' && <ProfileList open={openProfile} flaggedOnly={!!current.quickFilter} setFlaggedOnly={setQuickFilter} pendingOnly={current.context === 'pending'} showAll={() => go('profiles')} />}
      {current.view === 'profile-view' && <ProfileView openAssignment={openAssignment} alertsOnly={!!current.alertsOnly} id={current.id!} back={back} />}
      {current.view === 'applications' && <Applications />}
      {current.view === 'assignments' && <AssignmentList user={user} open={openAssignment} reviewingOnly={current.context === 'reviewing'} showAll={() => go('assignments')} />}
      {current.view === 'assignment-view' && <AssignmentView id={current.id!} user={user} back={back} />}
      {current.view === 'finance' && <Finance />}
      {current.view === 'reports' && <Reports />}
    </main></div>
  </div>;
}

function App() {
  const [user, setUser] = useState<User | null>();
  const [error, setError] = useState('');
  const [guestClassId, setGuestClassId] = useState<string>();
  const [auth, setAuth] = useState<'login' | 'register'>();
  const [saved, setSaved] = useState(false);
  const [homeVersion, setHomeVersion] = useState(0);
  const [scroll, setScroll] = useState(0);
  useEffect(() => {
    api<User>('/auth/me').then(setUser).catch(failure => {
      if (!(failure instanceof ApiError) || failure.status !== 401) setError('Không kết nối được với máy chủ. Hãy kiểm tra ứng dụng đang chạy.');
      setUser(null);
    });
  }, []);
  if (user === undefined) return <main className="startup" role="status"><Mark /><span>Đang mở CLB Gia sư…</span></main>;
  if (error) return <main className="startup"><Mark /><p role="alert">{error}</p><button className="button primary" onClick={() => location.reload()}>Thử lại</button></main>;
  if (user) {
    return <Workspace user={user} initialRequestId={user.role === 'tutor' ? guestClassId : undefined}
      logout={() => { setGuestClassId(undefined); setAuth(undefined); setSaved(false); setUser(null); }} />;
  }
  function browse(showSaved: boolean) {
    setSaved(showSaved);
    setGuestClassId(undefined);
    window.scrollTo(0, 0);
  }
  function goHome() {
    setSaved(false);
    setGuestClassId(undefined);
    setAuth(undefined);
    setHomeVersion(v => v + 1);
    window.scrollTo(0, 0);
  }
  return <div className="guest-shell">
    {auth && <Auth login={setUser} register={auth === 'register'} back={() => setAuth(undefined)} home={goHome} forApplication={Boolean(guestClassId)} />}
    <div hidden={Boolean(auth)}>
      <GuestHeader saved={saved} browse={browse} home={goHome} auth={setAuth} />
      <main>
        <div hidden={Boolean(guestClassId)}>
          <Catalog guest key={`${saved}-${homeVersion}`} savedOnly={saved} open={id => {
            setScroll(window.scrollY); setGuestClassId(id); window.scrollTo(0, 0);
          }} />
        </div>
        {guestClassId && <div className="work-content guest-detail">
          <PublicRequestView id={guestClassId} back={() => {
            setGuestClassId(undefined);
            requestAnimationFrame(() => window.scrollTo(0, scroll));
          }} signIn={() => { setAuth('login'); window.scrollTo(0, 0); }} />
        </div>}
      </main>
      <GuestFooter home={goHome} />
    </div>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
