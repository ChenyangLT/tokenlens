import React from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import type { ConfirmOptions, ToastItem } from "../store";
import { Spinner } from "./ui";

export function ToastHost({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: number) => void }) {
  return (
    <div className="toast-host" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          <span className="toast-icon">
            {t.tone === "success" ? <CheckCircle2 size={17} /> : t.tone === "error" ? <XCircle size={17} /> : t.tone === "warning" ? <AlertTriangle size={17} /> : <Info size={17} />}
          </span>
          <span className="toast-msg">{t.message}</span>
          <button className="toast-close" onClick={() => onDismiss(t.id)} aria-label="关闭提示"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}

export function ConfirmDialog({ title, body, confirmLabel = "确认", danger = false, onConfirm, onClose, busy = false }: {
  title: string; body: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void | Promise<void>; onClose: () => void; busy?: boolean;
}) {
  return (
    <div className="modal-layer" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-backdrop" onClick={() => { if (!busy) onClose(); }} />
      <div className="modal-card">
        <div className={`modal-icon ${danger ? "modal-icon-danger" : ""}`}>{danger ? <AlertTriangle size={22} /> : <Info size={22} />}</div>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>取消</button>
          <button className={`btn ${danger ? "btn-danger" : "btn-primary"}`} disabled={busy} onClick={() => void onConfirm()}>{busy && <Spinner size={14} />} {confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
