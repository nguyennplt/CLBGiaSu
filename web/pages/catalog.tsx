import { areas, grades, isOtherGrade, isOtherArea, subjects, isOtherSubject, normalizeChoice, matchesSubject } from '../choices.ts';
import { useState } from 'react';
import { ArrowRight, ArrowUpDown, BookOpen, Bookmark, CalendarDays, ChevronDown, GraduationCap,
  LayoutGrid, List, MapPin, Monitor, RotateCcw, Search, X } from 'lucide-react';
import type { PublicClass } from '../domain.ts';
import { Banner, readSavedClassIds, savedClassesEvent, savedClassesKey, subjectStyle } from '../components/club.tsx';
import { useResource, vnd } from '../components/ui.tsx';

const noFilters = { subject: '', grade: '', area: '', mode: '', keyword: false };

function ClassFilters({ classes, activeFilters, apply }: {
  classes: PublicClass[];
  activeFilters: typeof noFilters;
  apply: (filters: typeof noFilters) => void;
}) {
  const [subject, setSubject] = useState('');
  const [mode, setMode] = useState('');
  const other = subject === '__other__';
  function options(key: 'subject' | 'grade' | 'area') {
    const choices = { subject: subjects, grade: grades, area: areas }[key];
    return [...new Set(classes.map(item => key === 'area' && item.mode === 'online' ? '' : normalizeChoice(item[key] ?? '', choices)).filter(value => value && (key !== 'area' || areas.includes(value)) && (key !== 'grade' || !isOtherGrade(value))))]
      .sort((a, b) => a!.localeCompare(b!, 'vi', { numeric: true }))
      .map(value => <option key={value} value={value}>{value}</option>);
  }
  return <form id="class-search" className="class-filters" aria-label="Lọc lớp" onReset={() => { setSubject(''); setMode(''); apply(noFilters); }} onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    apply({ ...noFilters, ...Object.fromEntries(data), keyword: other, subject: String(data.get('subject') ?? '').trim() });
  }}>
    <label data-active={activeFilters.subject || activeFilters.keyword ? 'true' : undefined}><BookOpen /><span>Môn học</span>
      <select name={other ? undefined : 'subject'} value={subject} onChange={e => setSubject(e.target.value)}>
        <option value="">Tất cả môn học</option>{options('subject')}<option value="__other__">Khác</option>
      </select><ChevronDown />
    </label>
    <label data-active={activeFilters.grade ? 'true' : undefined}><GraduationCap /><span>Khối lớp</span>
      <select name="grade" aria-label="Khối lớp"><option value="">Tất cả khối lớp</option>{options('grade')}{classes.some(item => isOtherGrade(item.grade)) && <option value="__other__">Khác</option>}</select><ChevronDown />
    </label>
    <label data-active={activeFilters.area ? 'true' : undefined}><MapPin /><span>Khu vực</span>
      <select name="area" aria-label="Khu vực" key={mode === 'online' ? 'online' : 'local'} disabled={mode === 'online'}><option value="">Tất cả khu vực</option>{options('area')}{classes.some(item => item.mode !== 'online' && isOtherArea(item.area)) && <option value="__other__">Khác</option>}</select><ChevronDown />
    </label>
    <label data-active={activeFilters.mode ? 'true' : undefined}><Monitor /><span>Hình thức</span>
      <select name="mode" value={mode} onChange={e => setMode(e.target.value)}><option value="">Tất cả hình thức</option>
        <option value="onsite">Trực tiếp</option><option value="online">Trực tuyến</option>
      </select><ChevronDown />
    </label>
    <button className="button primary" aria-label="Lọc" title="Tìm lớp"><Search size={19} /> Tìm lớp</button>
    {other && <div className="catalog-custom">
      <input type="search" name="subject" aria-label="Tìm môn khác" placeholder="Để trống để xem tất cả môn khác" maxLength={120} />
    </div>}
  </form>;
}

function ClassCard({ item, saved, toggle, open }: {
  item: PublicClass; saved: boolean; toggle: () => void; open: (id: string) => void;
}) {
  const { Icon, tone } = subjectStyle(item.subject);
  return <li className="class-card">
    <div className="class-heading">
      <span className={'subject-icon ' + tone}><Icon size={25} /></span>
      <div className="class-heading-text">
        <h3>{item.subject} · <span>{item.grade}</span></h3>
        <small className="class-code">{item.code}</small>
      </div>
      <button className="icon-button save" aria-label={'Lưu lớp ' + item.code} aria-pressed={saved} onClick={toggle}
        title={saved ? 'Bỏ lưu lớp' : 'Lưu lớp trên trình duyệt này'}><Bookmark fill={saved ? 'currentColor' : 'none'} /></button>
    </div>
    <div className="class-info">
      <div><MapPin /><span>{item.mode === 'online' ? 'Toàn quốc' : item.area || 'Chưa cập nhật khu vực'}</span>
        {item.mode && <span className={'mode ' + item.mode}>{item.mode === 'online' ? 'Trực tuyến' : 'Trực tiếp'}</span>}
      </div>
      <div><CalendarDays /><span>{item.schedule || 'Lịch học trao đổi sau'}</span></div>
    </div>
    <div className="class-footer">
      <span className="salary-text"><strong>{vnd(item.monthlySalary)}</strong><span> / tháng</span></span>
      <button className="button text detail-link" aria-label={'Xem ' + item.code} onClick={() => open(item._id)}>
        Chi tiết <ArrowRight size={16} />
      </button>
    </div>
  </li>;
}

export function Catalog({ guest = false, savedOnly = false, open }: {
  guest?: boolean; savedOnly?: boolean; open: (id: string) => void;
}) {
  const { data, error, refresh } = useResource<PublicClass[]>(guest ? '/public/requests' : '/requests', true);
  const [saved, setSaved] = useState(readSavedClassIds);
  const [storageError, setStorageError] = useState(false);
  const [filters, setFilters] = useState(noFilters);
  const [sort, setSort] = useState('recent');
  const [list, setList] = useState(false);
  const filtered = Object.values(filters).some(Boolean);
  const classes = (data ?? []).filter(item => !savedOnly || saved.includes(item._id));
  const results = classes.filter(item => (filters.keyword
    ? (filters.subject ? matchesSubject(item.subject, filters.subject) : isOtherSubject(item.subject))
    : !filters.subject || normalizeChoice(item.subject, subjects) === filters.subject)
    && (!filters.grade || (filters.grade === '__other__' ? isOtherGrade(item.grade) : normalizeChoice(item.grade, grades) === filters.grade)) && (!filters.area || (item.mode !== 'online' && (filters.area === '__other__' ? isOtherArea(item.area) : normalizeChoice(item.area ?? '', areas) === filters.area)))
    && (!filters.mode || item.mode === filters.mode));
  if (sort !== 'recent') results.sort((a, b) => ((a.monthlySalary ?? 0) - (b.monthlySalary ?? 0)) * (sort === 'high' ? -1 : 1));

  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter(value => value !== id) : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem(savedClassesKey, JSON.stringify(next));
      window.dispatchEvent(new Event(savedClassesEvent));
      setStorageError(false);
    }
    catch { setStorageError(true); }
  }
  const banner = guest && !savedOnly;
  const title = savedOnly ? 'Lớp đã lưu' : 'Lớp đang tuyển';
  return <>
    {banner && <Banner />}
    <div className={'catalog' + (guest ? ' wrap' : '') + (banner ? ' with-banner' : '')}>
      {!banner && <header className="page-head"><div><h1>{title}</h1>
        {savedOnly ? <p>Các lớp còn tuyển mà bạn đã lưu trên trình duyệt này.</p>
          : !guest && <p>Tìm kiếm lớp dạy phù hợp theo môn học, khối lớp, khu vực và hình thức dạy.</p>}
      </div></header>}
      <ClassFilters classes={classes} activeFilters={filters} apply={setFilters} />
      <section aria-label="Kết quả tìm lớp" className="class-results">
        <header className="results-head">
          <div className="result-title">
            {banner ? <h2>{title}</h2> : <h2>Kết quả tìm lớp</h2>}
            {data && <span className="count" role="status">{results.length} lớp</span>}
            {filtered && <button className="button text clear-filter" form="class-search" type="reset"><X size={15}/> Xóa lọc</button>}
          </div>
          <div className="catalog-tools">
            <label><ArrowUpDown size={15} /><select aria-label="Sắp xếp lớp" value={sort} onChange={e => setSort(e.target.value)}>
              <option value="recent">Mới nhất</option><option value="high">Lương cao nhất</option><option value="low">Lương thấp nhất</option>
            </select><ChevronDown size={15} /></label>
            <div className="layout-switch">
              <button className="icon-button" aria-label="Dạng lưới" aria-pressed={!list} onClick={() => setList(false)}><LayoutGrid /></button>
              <button className="icon-button" aria-label="Dạng danh sách" aria-pressed={list} onClick={() => setList(true)}><List /></button>
            </div>
          </div>
        </header>
        {storageError && <p role="alert" className="notice error">Trình duyệt không cho phép lưu lớp. Lựa chọn sẽ mất khi rời trang.</p>}
        {error ? <div className="notice error error-inline" role="alert"><span>{error}</span> <button className="button secondary" onClick={refresh}><RotateCcw size={16} /> Thử lại</button></div>
          : !data ? <div className="class-cards loading" role="status" aria-label="Đang tải lớp"><div /><div /><div /></div>
          : results.length === 0 ? <div className="panel empty-state">
              <span className="empty-icon" aria-hidden="true">{savedOnly ? <Bookmark size={26} /> : <Search size={26} />}</span>
              <p className="empty">{filtered ? 'Không có lớp phù hợp. Hãy thử xóa bộ lọc.'
                : savedOnly ? 'Chưa có lớp đã lưu còn tuyển. Nhấn biểu tượng đánh dấu trên thẻ lớp để lưu lại.' : 'Chưa có lớp đang tuyển.'}</p>
            </div>
          : <ul className={'class-cards' + (list ? ' list-view' : '')}>
            {results.map(item => <ClassCard key={item._id} item={item} saved={saved.includes(item._id)} toggle={() => toggle(item._id)} open={open} />)}
          </ul>}
      </section>
    </div>
  </>;
}
