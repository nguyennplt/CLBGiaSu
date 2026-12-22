import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Form } from './ui.tsx';

type ActionDialogProps = {
  trigger: string;
  title: string;
  description: string;
  submitLabel: string;
  submit: (data: FormData) => Promise<void>;
  children: ReactNode;
};

export function ActionDialog({ trigger, title, description, submitLabel, submit, children }: ActionDialogProps) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function save(data: FormData) {
    setSubmitting(true);
    try {
      await submit(data);
      setOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={nextOpen => { if (!submitting) setOpen(nextOpen); }}>
      <Dialog.Trigger asChild>
        <button className="button secondary" type="button">{trigger}</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="action-dialog-overlay" />
        <Dialog.Content className="action-dialog">
          <div className="dialog-header">
            <div>
              <Dialog.Title className="action-dialog-title">{title}</Dialog.Title>
              <Dialog.Description className="muted">{description}</Dialog.Description>
            </div>
            <Dialog.Close className="icon-button" aria-label="Đóng hộp thoại" disabled={submitting}>
              <X size={20} />
            </Dialog.Close>
          </div>
          <Form label={submitLabel} submit={save} secondaryAction={
            <Dialog.Close asChild>
              <button className="button text" type="button" disabled={submitting}>Quay lại</button>
            </Dialog.Close>
          }>{children}</Form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
