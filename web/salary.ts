const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const units = ['', 'nghìn', 'triệu', 'tỷ'];

export function salaryInWords(value: number) {
  if (!Number.isSafeInteger(value) || value < 1 || value > 1_000_000_000) return '';
  const words: string[] = [];
  for (let index = 3; index >= 0; index--) {
    const group = Math.floor(value / (1000 ** index)) % 1000;
    if (!group) continue;
    const hundreds = Math.floor(group / 100);
    const tens = Math.floor(group / 10) % 10;
    const ones = group % 10;
    const readHundreds = hundreds > 0 || words.length > 0;
    if (readHundreds) words.push(digits[hundreds], 'trăm');
    if (tens >= 2) words.push(digits[tens], 'mươi');
    else if (tens === 1) words.push('mười');
    else if (readHundreds && ones) words.push('lẻ');
    if (ones === 1 && tens >= 2) words.push('mốt');
    else if (ones === 5 && tens > 0) words.push('lăm');
    else if (ones) words.push(digits[ones]);
    if (index) words.push(units[index]);
  }
  return words.join(' ') + ' đồng';
}
