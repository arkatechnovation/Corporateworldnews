"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function ContentPreview({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); };
  }, []);
  return <dialog ref={ref} className="admin-preview" aria-label={title} onCancel={onClose}>
    <header className="admin-preview-toolbar"><div><strong>{title}</strong><p>Private preview of your current changes. This does not publish anything.</p></div><button type="button" className="outline-button" onClick={onClose} autoFocus>Back to editing</button></header>
    <div className="admin-preview-content">{children}</div>
  </dialog>;
}
