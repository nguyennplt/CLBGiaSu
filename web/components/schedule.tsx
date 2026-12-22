import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { WeeklySlot } from '../schedule.ts';
import '../styles/schedule.css';

const WEEK_DAYS = [
  { value: 2, short: 'T2', full: 'Thứ 2' },
  { value: 3, short: 'T3', full: 'Thứ 3' },
  { value: 4, short: 'T4', full: 'Thứ 4' },
  { value: 5, short: 'T5', full: 'Thứ 5' },
  { value: 6, short: 'T6', full: 'Thứ 6' },
  { value: 7, short: 'T7', full: 'Thứ 7' },
  { value: 8, short: 'CN', full: 'Chủ nhật' },
] as const;

interface EditorRow {
  key: number;
  days: number[];
  start: string;
  end: string;
}

function slotHasInput(slot: { days: number[]; start: string; end?: string }) {
  return slot.days.length > 0 || slot.start !== '' || Boolean(slot.end);
}

function normalizeDays(days: number[]) {
  return [...new Set(days.filter(day => Number.isInteger(day) && day >= 2 && day <= 8))].sort((a, b) => a - b);
}

function toWeeklySlot(row: EditorRow): WeeklySlot {
  const days = normalizeDays(row.days);
  return row.end ? { days, start: row.start, end: row.end } : { days, start: row.start };
}

function slotsSignature(slots: readonly WeeklySlot[]) {
  return JSON.stringify(
    slots.filter(slotHasInput).map(slot => ({
      days: normalizeDays(slot.days),
      start: slot.start,
      end: slot.end ?? '',
    })),
  );
}

function SlotRow({
  row,
  index,
  canRemove,
  firstDayRef,
  onChange,
  onRemove,
}: {
  row: EditorRow;
  index: number;
  canRemove: boolean;
  firstDayRef?: (node: HTMLButtonElement | null) => void;
  onChange: (next: EditorRow) => void;
  onRemove: () => void;
}) {
  const startRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLInputElement>(null);
  const hasAny = slotHasInput(row);
  const missingDays = hasAny && row.days.length === 0;
  const missingStart = hasAny && !row.start;
  const invalidEnd = Boolean(row.start && row.end && row.end <= row.start);

  useEffect(() => {
    const startInput = startRef.current;
    if (startInput) {
      if (missingDays && missingStart) {
        startInput.setCustomValidity('Chọn ít nhất một thứ và giờ bắt đầu cho khung giờ này.');
      } else if (missingDays) {
        startInput.setCustomValidity('Chọn ít nhất một thứ cho khung giờ này.');
      } else {
        startInput.setCustomValidity('');
      }
    }
    const endInput = endRef.current;
    if (endInput) {
      endInput.setCustomValidity(invalidEnd ? 'Giờ kết thúc phải sau giờ bắt đầu.' : '');
    }
  }, [missingDays, missingStart, invalidEnd]);

  function toggleDay(day: number) {
    const exists = row.days.includes(day);
    const nextDays = exists ? row.days.filter(item => item !== day) : normalizeDays([...row.days, day]);
    onChange({ ...row, days: nextDays });
  }

  return (
    <div className={'schedule-row' + (missingDays || invalidEnd ? ' incomplete' : '')}>
      <div className="schedule-days-block">
        <span className="schedule-sublabel">Ngày học</span>
        <div className="schedule-days" role="group" aria-label={`Chọn thứ cho khung giờ ${index + 1}`}>
          {WEEK_DAYS.map((day, dayIndex) => {
            const active = row.days.includes(day.value);
            return (
              <button
                key={day.value}
                ref={dayIndex === 0 ? firstDayRef : undefined}
                type="button"
                className={'schedule-day' + (active ? ' selected' : '')}
                aria-pressed={active}
                aria-label={day.full}
                title={day.full}
                onClick={() => toggleDay(day.value)}
              >
                {day.short}
              </button>
            );
          })}
        </div>
      </div>

      <div className="schedule-times">
        <label className="schedule-time">
          <span>Bắt đầu</span>
          <input
            ref={startRef}
            type="time"
            value={row.start}
            required={hasAny}
            aria-label={`Giờ bắt đầu khung giờ ${index + 1}`}
            onChange={event => onChange({ ...row, start: event.target.value })}
          />
        </label>

        <label className="schedule-time">
          <span>Kết thúc <small>(tùy chọn)</small></span>
          <input
            ref={endRef}
            type="time"
            value={row.end}
            min={row.start || undefined}
            aria-label={`Giờ kết thúc khung giờ ${index + 1}`}
            onChange={event => onChange({ ...row, end: event.target.value })}
          />
        </label>

        <button
          type="button"
          className="schedule-remove"
          aria-label={`Xóa khung giờ ${index + 1}`}
          title="Xóa khung giờ"
          disabled={!canRemove}
          onClick={onRemove}
        >
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </div>

      {missingDays && (
        <p className="schedule-note" role="status">Chọn ít nhất một thứ cho khung giờ này.</p>
      )}
      {!missingDays && missingStart && (
        <p className="schedule-note" role="status">Chọn giờ bắt đầu cho khung giờ này.</p>
      )}
      {invalidEnd && (
        <p className="schedule-note" role="status">Giờ kết thúc phải sau giờ bắt đầu.</p>
      )}
    </div>
  );
}

export function ScheduleEditor({
  value,
  onChange,
}: {
  value: WeeklySlot[];
  onChange: (slots: WeeklySlot[]) => void;
}) {
  const nextKeyRef = useRef(1);
  const lastEmittedSigRef = useRef(slotsSignature(value));
  const pendingFocusKeyRef = useRef<number | null>(null);
  const firstDayRefs = useRef(new Map<number, HTMLButtonElement>());

  const makeEmptyRow = (): EditorRow => ({
    key: nextKeyRef.current++,
    days: [],
    start: '',
    end: '',
  });

  const rowsFromValue = (slots: readonly WeeklySlot[]): EditorRow[] => {
    const active = slots.filter(slotHasInput);
    if (!active.length) return [makeEmptyRow()];
    return active.map(slot => ({
      key: nextKeyRef.current++,
      days: normalizeDays(slot.days),
      start: slot.start,
      end: slot.end ?? '',
    }));
  };

  const [rows, setRows] = useState<EditorRow[]>(() => rowsFromValue(value));
  const incomingSig = slotsSignature(value);

  useEffect(() => {
    if (incomingSig === lastEmittedSigRef.current) return;
    lastEmittedSigRef.current = incomingSig;
    setRows(rowsFromValue(value));
  }, [incomingSig, value]);

  useEffect(() => {
    if (pendingFocusKeyRef.current == null) return;
    const target = firstDayRefs.current.get(pendingFocusKeyRef.current);
    pendingFocusKeyRef.current = null;
    target?.focus();
  }, [rows]);

  function commit(nextRows: EditorRow[]) {
    const safeRows = nextRows.length ? nextRows : [makeEmptyRow()];
    const nextSlots = safeRows.filter(slotHasInput).map(toWeeklySlot);
    lastEmittedSigRef.current = slotsSignature(nextSlots);
    setRows(safeRows);
    onChange(nextSlots);
  }

  function updateRow(key: number, nextRow: EditorRow) {
    commit(rows.map(item => (item.key === key ? nextRow : item)));
  }

  function removeRow(key: number) {
    if (rows.length <= 1) {
      commit([makeEmptyRow()]);
      return;
    }
    commit(rows.filter(item => item.key !== key));
  }

  function addRow() {
    const fresh = makeEmptyRow();
    pendingFocusKeyRef.current = fresh.key;
    setRows(current => [...current, fresh]);
  }

  return (
    <fieldset className="wide schedule-editor">
      <legend className="schedule-legend">Lịch học dự kiến</legend>
      <p className="schedule-hint">
        Chọn một hoặc nhiều ngày học cùng giờ. Có thể để trống khi lưu nháp.
      </p>
      <div className="schedule-rows">
        {rows.map((row, index) => (
          <SlotRow
            key={row.key}
            row={row}
            index={index}
            canRemove={rows.length > 1 || slotHasInput(row)}
            firstDayRef={node => {
              if (node) firstDayRefs.current.set(row.key, node);
              else firstDayRefs.current.delete(row.key);
            }}
            onChange={next => updateRow(row.key, next)}
            onRemove={() => removeRow(row.key)}
          />
        ))}
      </div>
      <div className="schedule-actions">
        <button type="button" className="button secondary schedule-add" disabled={rows.length >= 14} onClick={addRow}>
          <Plus size={16} aria-hidden="true" /> Thêm khung giờ
        </button>
      </div>
    </fieldset>
  );
}
