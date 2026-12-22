export interface WeeklySlot { days: number[]; start: string; end?: string }

export function scheduleError(slots: WeeklySlot[]) {
  const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  const sessions = new Map<number, WeeklySlot[]>();
  for (const slot of slots) {
    if (!slot.days.length || !validTime.test(slot.start)) return 'Chọn ngày học và giờ bắt đầu cho từng khung giờ.';
    if (slot.end && (!validTime.test(slot.end) || slot.end <= slot.start)) return 'Giờ kết thúc phải sau giờ bắt đầu.';
    for (const day of slot.days) {
      if (!Number.isInteger(day) || day < 2 || day > 8) return 'Ngày học không hợp lệ.';
      const others = sessions.get(day) ?? [];
      if (others.some(other => other.start === slot.start ||
        (other.start < slot.start ? (other.end ?? other.start) > slot.start : (slot.end ?? slot.start) > other.start))) {
        return 'Các buổi học cùng ngày không được trùng giờ.';
      }
      others.push(slot);
      sessions.set(day, others);
    }
  }
  return '';
}

export function formatSchedule(slots: WeeklySlot[]) {
  return slots.map(({ days, start, end }) => {
    const labels = [...days].sort((a,b) => a-b).map(day => day === 8 ? 'Chủ nhật' : 'Thứ ' + day);
    return labels.join(', ') + ' · ' + start + (end ? ' – ' + end : '');
  }).join(' / ');
}

// Chỉ chuyển lịch cũ nếu đọc được đầy đủ cả thứ và giờ.
export function readWeeklySchedule(text: string): WeeklySlot[] {
  if (!text) return [];
  const slots: WeeklySlot[] = [];
  for (const part of text.split(' / ')) {
    const match = /^(.+?)(?:,| ·)\s*(\d{2}:\d{2})(?:\s*[–-]\s*(\d{2}:\d{2}))?$/iu.exec(part.trim());
    if (!match) return [];
    const days = match[1].split(/\s*(?:,| và )\s*/iu).map(label =>
      /^chủ nhật$/iu.test(label) ? 8 : Number(label.replace(/^thứ\s*/iu, '')));
    slots.push({ days, start: match[2], end: match[3] });
  }
  return scheduleError(slots) ? [] : slots;
}
