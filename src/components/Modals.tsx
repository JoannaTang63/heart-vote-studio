import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { KeyRound, LoaderCircle, X } from 'lucide-react';
import { api, ApiClientError } from '../api';

interface ModalFrameProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
  labelId: string;
}

function ModalFrame({ title, onClose, children, testId, labelId }: ModalFrameProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby={labelId} data-testid={testId}>
        <button type="button" className="modal-close" aria-label="关闭弹窗" onClick={onClose}>
          <X size={20} />
        </button>
        <h2 id={labelId}>{title}</h2>
        {children}
      </section>
    </div>
  );
}

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'pink' | 'lavender';
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ title, description, confirmLabel, tone = 'pink', busy, onConfirm, onCancel }: ConfirmDialogProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirmRef.current?.focus();
  }, []);

  return (
    <ModalFrame title={title} onClose={busy ? () => undefined : onCancel} testId="confirm-dialog" labelId="confirm-dialog-title">
      <p className="modal-description">{description}</p>
      <div className="modal-actions">
        <button type="button" className="soft-button" onClick={onCancel} disabled={busy}>先不操作</button>
        <button
          ref={confirmRef}
          type="button"
          className={`confirm-button confirm-button--${tone}`}
          data-testid="confirm-action"
          onClick={onConfirm}
          disabled={busy}
        >
          {busy && <LoaderCircle className="spin" size={17} />}
          {busy ? '正在处理…' : confirmLabel}
        </button>
      </div>
    </ModalFrame>
  );
}

interface PasswordModalProps {
  onClose: () => void;
  onChanged: () => void;
}

export function PasswordModal({ onClose, onChanged }: PasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 8) {
      setError('新密码至少需要 8 个字符哦');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.changePassword(currentPassword, newPassword);
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : '修改失败，请稍后再试');
      setSubmitting(false);
    }
  }

  return (
    <ModalFrame title="换一把更安全的小钥匙" onClose={onClose} testId="password-modal" labelId="password-modal-title">
      <p className="modal-description">修改成功后，其他浏览器或设备上的登录会失效，当前设备继续保持登录。</p>
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="field-group">
          <label htmlFor="current-password">当前密码</label>
          <input
            id="current-password"
            data-testid="current-password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
            maxLength={128}
          />
        </div>
        <div className="field-group">
          <label htmlFor="new-password">新密码（至少 8 个字符）</label>
          <input
            id="new-password"
            data-testid="new-password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            minLength={8}
            maxLength={128}
            required
          />
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="soft-button" onClick={onClose} disabled={submitting}>取消</button>
          <button type="submit" className="confirm-button confirm-button--pink" data-testid="password-submit" disabled={submitting}>
            {submitting ? <LoaderCircle className="spin" size={17} /> : <KeyRound size={17} />}
            {submitting ? '正在更新…' : '确认修改密码'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}
