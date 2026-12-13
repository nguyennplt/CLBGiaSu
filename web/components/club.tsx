import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Atom, BookOpenText, Calculator, FlaskConical, Globe2, Languages, X } from 'lucide-react';
import logo from '../assets/logo-gs.jpg';
import campus from '../assets/campus.webp';

export const savedClassesKey = 'hcmue.savedClasses';
export const savedClassesEvent = 'hcmue:saved-classes';

export function readSavedClassIds(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(savedClassesKey) ?? '[]');
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
  } catch { return []; }
}

export function useSavedCount() {
  const [count, setCount] = useState(() => readSavedClassIds().length);
  useEffect(() => {
    const sync = () => setCount(readSavedClassIds().length);
    window.addEventListener(savedClassesEvent, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(savedClassesEvent, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return count;
}

export function subjectStyle(subject: string) {
  if (/toán/i.test(subject)) return { Icon: Calculator, tone: 'blue' as const };
  if (/tiếng|anh văn/i.test(subject)) return { Icon: Languages, tone: 'orange' as const };
  if (/l[ýí]/i.test(subject)) return { Icon: Atom, tone: 'violet' as const };
  if (/hóa|hoá/i.test(subject)) return { Icon: FlaskConical, tone: 'teal' as const };
  if (/văn/i.test(subject)) return { Icon: BookOpenText, tone: 'pink' as const };
  return { Icon: Globe2, tone: 'blue' as const };
}

export function Mark() {
  return <span className="brand"><img src={logo} alt="" width="46" height="46" />
    <span>CLB Gia sư<small>HCMUE</small></span>
  </span>;
}

export function Banner() {
  return <div className="banner">
    <img src={campus} className="campus" alt="" fetchPriority="high" />
    <div className="wrap">
      <h1>Gieo tri thức,<br /><span>Mở tương lai</span></h1>
      <p>Tìm lớp dạy phù hợp với chuyên môn và lịch của bạn.</p>
      <svg className="plane" viewBox="0 0 190 115" fill="none" aria-hidden="true">
        <path d="M2 107C73 97 97 30 65 40S76 114 152 33" stroke="currentColor" strokeWidth="1.7" strokeDasharray="6 6"/>
        <path d="m130 23 57-20-22 52-10-18-10 8 1-14z" fill="white" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
        <path d="m146 31 41-28-32 34-10 8z" fill="currentColor"/>
      </svg>
    </div>
  </div>;
}

function Guide({ home }: { home: () => void }) {
  return <Dialog.Root>
    <Dialog.Trigger>Hướng dẫn nhận lớp</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="action-dialog-overlay" />
      <Dialog.Content className="action-dialog guide">
        <div className="dialog-header">
          <div>
            <Dialog.Title className="action-dialog-title">Hướng dẫn nhận lớp</Dialog.Title>
            <Dialog.Description className="muted">Gia sư cần có hồ sơ được CLB duyệt để ứng tuyển.</Dialog.Description>
          </div>
          <Dialog.Close className="icon-button" aria-label="Đóng hướng dẫn"><X size={20} /></Dialog.Close>
        </div>
        <ol className="guide-steps">
          <li>
            <span className="step-num" aria-hidden="true">1</span>
            <div><b>Đăng ký gia sư</b><p>Tạo tài khoản, vào Hồ sơ gia sư và gửi thông tin cùng minh chứng để CLB xét duyệt.</p></div>
          </li>
          <li>
            <span className="step-num" aria-hidden="true">2</span>
            <div><b>Tìm lớp và ứng tuyển</b><p>Kiểm tra khu vực, lịch học, lương và yêu cầu của lớp. Chọn “Ứng tuyển nhận lớp” rồi theo dõi kết quả trong “Ứng tuyển của tôi”.</p></div>
          </li>
          <li>
            <span className="step-num" aria-hidden="true">3</span>
            <div><b>Nhận lớp và đối soát phí</b><p>Khi CLB giao lớp, vào “Lớp được giao” để xem phí và khai báo chuyển khoản. Bạn có thể xem liên hệ phụ huynh sau khi CLB xác nhận đã nhận đủ phí.</p></div>
          </li>
        </ol>
        <div className="guide-footer">
          <Dialog.Close asChild>
            <button type="button" className="button primary" onClick={home}>
              Về trang chủ <ArrowRight size={16} />
            </button>
          </Dialog.Close>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function GuestHeader({ saved, browse, home, auth }: {
  saved: boolean; browse: (saved: boolean) => void; home: () => void; auth: (view: 'login' | 'register') => void;
}) {
  const savedCount = useSavedCount();
  return <header className="guest-bar"><div className="wrap">
    <button type="button" className="home" onClick={home} title="Về trang chủ"><Mark /></button>
    <nav aria-label="Điều hướng chính">
      <button aria-current={!saved ? 'page' : undefined} onClick={() => browse(false)}>Tìm lớp</button>
      <button aria-current={saved ? 'page' : undefined} onClick={() => browse(true)}>
        Lớp đã lưu{savedCount > 0 && <span className="nav-badge" aria-hidden="true">{savedCount}</span>}
      </button>
      <Guide home={home} />
    </nav>
    <div className="auth-buttons">
      <button className="button secondary" onClick={() => auth('login')}>Đăng nhập</button>
      <button className="button primary" onClick={() => auth('register')}><span>Đăng ký<span className="register-extra"> gia sư</span></span></button>
    </div>
  </div></header>;
}

export function GuestFooter({ home }: { home: () => void }) {
  return <footer className="guest-footer"><div className="wrap">
    <div className="footer-brand">
      <button type="button" className="home" onClick={home} title="Về trang chủ"><Mark /></button>
      <p>Gieo tri thức, Mở tương lai · Câu lạc bộ Gia sư Trường Đại học Sư phạm TP. Hồ Chí Minh.</p>
    </div>
    <div className="footer-links">
      <a className="button secondary" href="https://www.facebook.com/clbgiasuHCMUE" target="_blank" rel="noreferrer">
        Fanpage CLB <ArrowUpRight size={16} />
      </a>
    </div>
  </div></footer>;
}
