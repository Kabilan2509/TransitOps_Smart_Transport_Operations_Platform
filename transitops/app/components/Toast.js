'use client';

import { CheckCircle, AlertCircle, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  if (!toast) return null;

  return (
    <div className="toast-container">
      <div className={`toast toast-${toast.type}`}>
        {toast.type === 'success' ? (
          <CheckCircle size={18} style={{ color: 'var(--accent-success)' }} />
        ) : (
          <AlertCircle size={18} style={{ color: 'var(--accent-danger)' }} />
        )}
        <span className="toast-message">{toast.message}</span>
        <button className="toast-close" onClick={onClose} aria-label="Close notification">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
