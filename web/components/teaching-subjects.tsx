import { useState } from 'react';
import { X } from 'lucide-react';
import { isPlaceholder, subjectList, subjects } from '../choices.ts';
import { Field } from './ui.tsx';
import '../styles/subjects.css';

export function TeachingSubjects({ initial = '' }: { initial?: string }) {
  const [selected, setSelected] = useState(() => subjectList(initial));
  const [other, setOther] = useState(false);
  const [custom, setCustom] = useState('');
  const names = subjectList([...selected, custom].join(', '));
  const pending = subjectList(custom);
  const invalid = other && (!pending.length || pending.some(isPlaceholder));
  function addCustom() {
    if (invalid || names.join(', ').length > 180) return;
    setSelected(names);
    setCustom('');
    setOther(false);
  }
  return <div className="teaching-subjects">
    <Field label="Môn có thể dạy">
      <select required={!selected.length} value={other ? '__other__' : ''} onChange={event => {
        const value = event.target.value;
        setOther(value === '__other__');
        setCustom('');
        if (value && value !== '__other__') setSelected([...selected, value]);
      }}>
        <option value="">{selected.length ? 'Chọn thêm môn' : 'Chọn một hoặc nhiều môn'}</option>
        {subjects.filter(name => !selected.includes(name)).map(name => <option key={name}>{name}</option>)}
        <option value="__other__">Khác</option>
      </select>
    </Field>
    {other && <div className="subject-entry">
      <input type="text" required maxLength={120} aria-label="Tên môn khác" placeholder="Ví dụ: Tiếng Tây Ban Nha"
        value={custom} onChange={e => {
          const entries = subjectList(e.target.value);
          e.target.setCustomValidity(!entries.length || entries.some(isPlaceholder) ? 'Nhập tên môn cụ thể.' : '');
          setCustom(e.target.value);
        }}
        onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addCustom(); } }} />
      <button type="button" className="button secondary" onClick={addCustom} disabled={invalid || names.join(', ').length > 180}>Thêm</button>
    </div>}
    <input type="hidden" name="subjects" value={names.join(', ')} />
    {selected.length > 0 && <div className="subject-tags">{selected.map(name =>
      <button type="button" key={name} aria-label={'Gỡ môn ' + name}
        onClick={() => setSelected(selected.filter(item => item !== name))}>{name}<X size={14} /></button>)}</div>}
    {custom && invalid && <small role="alert">Nhập tên môn cụ thể.</small>}
    {names.join(', ').length > 180 && <small role="alert">Danh sách môn vượt quá 180 ký tự. Hãy rút gọn trước khi gửi.</small>}
  </div>;
}
