import {useEffect, type ReactNode} from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}

export function Modal({open, onClose, wide, children}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="ov"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`md${wide ? ' wide' : ''}`}>{children}</div>
    </div>
  );
}
