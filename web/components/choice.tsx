import { useEffect, useId, useRef, useState } from 'react';
import { normalizeChoice } from '../choices.ts';
import '../styles/choice.css';

const OTHER_VALUE = '__other__';

function stripAccents(value: string) {
  return value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

function isOtherWord(value: string) {
  return /^(khac|__other__)(…|\.{3})?$/u.test(stripAccents(value));
}

export interface ChoiceFieldProps {
  label: string;
  name: string;
  options: readonly string[];
  placeholder: string;
  defaultValue?: string;
  required?: boolean;
  otherFilterName?: string;
  maxLength: number;
}

function resolveInitial(defaultValue: string | undefined, options: readonly string[]) {
  const raw = (defaultValue ?? '').trim();
  if (!raw || isOtherWord(raw)) return { selected: '', custom: '' };
  const normalized = normalizeChoice(raw, options);
  if (options.includes(normalized)) return { selected: normalized, custom: '' };
  return { selected: OTHER_VALUE, custom: raw };
}

function customValidationMessage(value: string, required: boolean) {
  const trimmed = value.trim();
  if (isOtherWord(trimmed)) return 'Vui lòng nhập giá trị cụ thể, không nhập “Khác”.';
  if (required && !trimmed) return 'Vui lòng nhập giá trị cụ thể.';
  return '';
}

export function ChoiceField({
  label,
  name,
  options,
  placeholder,
  defaultValue = '',
  required = false,
  otherFilterName,
  maxLength,
}: ChoiceFieldProps) {
  const selectId = useId();
  const selectRef = useRef<HTMLSelectElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const optionsKey = options.join('\0');

  const initial = resolveInitial(defaultValue, options);
  const [selected, setSelected] = useState(initial.selected);
  const [custom, setCustom] = useState(initial.custom);
  const isOther = selected === OTHER_VALUE;

  useEffect(() => {
    const next = resolveInitial(defaultValue, optionsRef.current);
    setSelected(next.selected);
    setCustom(next.custom);
  }, [defaultValue, optionsKey]);

  useEffect(() => {
    const form = selectRef.current?.form;
    if (!form) return;
    const onReset = () => {
      const next = resolveInitial(defaultValue, optionsRef.current);
      setSelected(next.selected);
      setCustom(next.custom);
    };
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  }, [defaultValue, optionsKey]);

  useEffect(() => {
    if (!isOther || !inputRef.current) return;
    inputRef.current.setCustomValidity(customValidationMessage(custom, required));
  }, [isOther, custom, required]);

  return (
    <div className="field choice-field">
      <label htmlFor={selectId}>{label}</label>
      <select
        ref={selectRef}
        id={selectId}
        name={isOther ? undefined : name}
        value={selected}
        required={required && !isOther}
        onChange={event => {
          const next = event.target.value;
          setSelected(next);
          if (next === OTHER_VALUE) {
            requestAnimationFrame(() => inputRef.current?.focus());
          } else {
            setCustom('');
          }
        }}
      >
        <option value="">{placeholder}</option>
        {options.map(option => <option key={option} value={option}>{option}</option>)}
        <option value={OTHER_VALUE}>Khác</option>
      </select>
      {isOther && otherFilterName && !custom.trim() && <input type="hidden" name={otherFilterName} value="1" />}
      {isOther && (
        <input
          ref={inputRef}
          className="choice-custom"
          type="text"
          name={name}
          value={custom}
          required={required}
          maxLength={maxLength}
          aria-label={`Nhập ${label.toLowerCase()} khác`}
          placeholder={otherFilterName ? (name === 'grade' ? 'Tất cả khối khác' : name === 'area' ? 'Tất cả khu vực khác' : 'Tất cả môn khác') : `Nhập ${label.toLowerCase()} khác…`}
          onChange={event => {
            const next = event.target.value;
            setCustom(next);
            event.currentTarget.setCustomValidity(customValidationMessage(next, required));
          }}
        />
      )}
    </div>
  );
}
