// Tên hiển thị cũng là giá trị lưu. Danh mục mở để giữ các môn và khu vực ngoài danh sách.
export const subjects: readonly string[] = [
  'Toán', 'Tiếng Việt', 'Ngữ văn', 'Tiếng Anh', 'Vật lý', 'Hóa học', 'Sinh học', 'Lịch sử', 'Địa lý',
  'Tin học', 'Khoa học tự nhiên', 'Lịch sử và Địa lý', 'Khoa học', 'Tự nhiên và Xã hội', 'Công nghệ',
  'Giáo dục công dân', 'Giáo dục kinh tế và pháp luật', 'Âm nhạc', 'Mỹ thuật', 'Giáo dục thể chất',
  'Tiếng Pháp', 'Tiếng Trung', 'Tiếng Nhật', 'Tiếng Hàn',
];
export const grades: readonly string[] = [
  'Mầm non', ...Array.from({ length: 12 }, (_, index) => 'Lớp ' + (index + 1)),
];
// Giữ cách gọi khu vực quen thuộc của các đơn hiện có.
export const city = 'Thành phố Hồ Chí Minh';
export const districts: readonly string[] = [
  ...Array.from({ length: 12 }, (_, index) => 'Quận ' + (index + 1)),
  'Bình Tân', 'Bình Thạnh', 'Gò Vấp', 'Phú Nhuận', 'Tân Bình', 'Tân Phú', 'Thủ Đức',
  'Bình Chánh', 'Cần Giờ', 'Củ Chi', 'Hóc Môn', 'Nhà Bè',
];
export const areas = districts;

export function isOtherArea(value: string) {
  return !!value?.trim() && !areas.includes(normalizeChoice(value, areas))
    && !['khong gioi han khu vuc', 'toan quoc', 'truc tuyen', 'online'].includes(searchKey(value));
}

export function isOtherGrade(value: string) {
  return !!value.trim() && !grades.includes(normalizeChoice(value, grades));
}

export function teachingAddress(request: { area: string; mode?: string }, detail: string) {
  if (request.mode === 'online') return 'Trực tuyến';
  if (!detail) return '';
  const parts = [detail];
  if (request.area && !detail.toLowerCase().includes(request.area.toLowerCase())) parts.push(request.area);
  if (!/hồ chí minh|hcm/iu.test(detail)) parts.push(city);
  return parts.join(', ');
}

export const qualifications = ['Sinh viên năm nhất', 'Sinh viên năm hai', 'Sinh viên năm ba', 'Sinh viên năm tư',
  'Sinh viên năm thứ năm', 'Sinh viên năm thứ sáu'];

export function searchKey(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

// Chỉ bỏ dấu khi chính từ khóa được nhập không dấu. "Hán" và "Hàn" là hai tên khác nhau.
function markedKey(value: string) {
  return value.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ')
    .replaceAll('hoá', 'hóa').replaceAll('hoà', 'hòa');
}

export function matchesSubject(value: string, keyword: string) {
  const key = markedKey(keyword);
  return key === searchKey(key) ? searchKey(value).includes(key) : markedKey(value).includes(key);
}

export function normalizeChoice(value: string, options: readonly string[]): string {
  const clean = value.normalize('NFC').trim().replace(/\s+/g, ' ');
  const key = markedKey(clean);
  const grade = /^(?:lớp ?|lop ?)?(1[0-2]|[1-9])$/.exec(key);
  if (grade && options.includes('Lớp ' + grade[1])) return 'Lớp ' + grade[1];
  const district = /^(?:q\.?|quận|quan) ?0?(1[0-2]|[1-9])$/.exec(key);
  if (district && options.includes('Quận ' + district[1])) return 'Quận ' + district[1];
  const localName = options.includes('Thủ Đức')
    ? key.replace(/^(?:tp\.?|thành phố|thanh pho|quận|quan|huyện|huyen) /, '') : key;
  const compare = localName === searchKey(localName) ? searchKey : markedKey;
  return options.find(option => compare(option) === localName) ?? clean;
}

export function isPlaceholder(value: string) {
  return /^(khac|tat ca( mon( hoc)?| khoi( lop)?| khu vuc)?|__other__)(…|\.{3})?$/u.test(searchKey(value));
}

export function isOtherSubject(value: string) {
  return !!value.trim() && !subjects.includes(normalizeChoice(value, subjects));
}

export function subjectList(value: string) {
  const names = new Map<string, string>();
  for (const part of value.split(/[,;\n]/)) {
    const name = normalizeChoice(part, subjects);
    if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
  }
  return [...names.values()];
}
