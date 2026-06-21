import React, { useState, useCallback } from 'react';
import { AlertTriangle, XCircle, CheckCircle, Info } from 'lucide-react';

// ─── Confirm Dialog Hook & Component ──────────────────────────────────────────

interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  confirmColor: string;
  onConfirm: () => void;
}

export function useConfirm() {
  const [state, setState] = useState<ConfirmState>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Confirmer',
    confirmColor: 'bg-red-600 hover:bg-red-700',
    onConfirm: () => {},
  });

  const confirm = useCallback(
    (opts: { title: string; message: string; confirmLabel?: string; color?: string }): Promise<boolean> => {
      return new Promise((resolve) => {
        setState({
          open: true,
          title: opts.title,
          message: opts.message,
          confirmLabel: opts.confirmLabel || 'Confirmer',
          confirmColor: opts.color || 'bg-red-600 hover:bg-red-700',
          onConfirm: () => {
            setState((s) => ({ ...s, open: false }));
            resolve(true);
          },
        });
      });
    },
    []
  );

  const cancel = useCallback(() => {
    setState((s) => ({ ...s, open: false }));
  }, []);

  const ConfirmDialog = (
    <ConfirmDialogModal
      open={state.open}
      title={state.title}
      message={state.message}
      confirmLabel={state.confirmLabel}
      confirmColor={state.confirmColor}
      onConfirm={state.onConfirm}
      onCancel={cancel}
    />
  );

  return { confirm, ConfirmDialog };
}

function ConfirmDialogModal({
  open,
  title,
  message,
  confirmLabel,
  confirmColor,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  confirmColor: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-150 border border-slate-200">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-full bg-red-50 border border-red-100 flex items-center justify-center mb-4">
            <AlertTriangle className="w-7 h-7 text-red-500" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <p className="text-sm text-slate-500 mt-1 leading-relaxed">{message}</p>
        </div>
        {/* Actions */}
        <div className="px-6 pb-6 flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 border border-slate-200 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 py-2.5 px-4 ${confirmColor} text-white rounded-xl font-semibold shadow-lg transition-colors`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Toast Notification Hook & Component ─────────────────────────────────────

type ToastType = 'success' | 'error' | 'info';

interface ToastState {
  visible: boolean;
  message: string;
  type: ToastType;
}

export function useToast() {
  const [toast, setToast] = useState<ToastState>({ visible: false, message: '', type: 'info' });

  const notify = useCallback((message: string, type: ToastType = 'info') => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast((s) => ({ ...s, visible: false })), 3500);
  }, []);

  const Toast = <ToastNotification state={toast} onClose={() => setToast((s) => ({ ...s, visible: false }))} />;

  return { notify, Toast };
}

const toastConfig: Record<ToastType, { bg: string; icon: React.ReactNode }> = {
  success: {
    bg: 'bg-emerald-600',
    icon: <CheckCircle className="w-5 h-5 text-white shrink-0" />,
  },
  error: {
    bg: 'bg-red-600',
    icon: <XCircle className="w-5 h-5 text-white shrink-0" />,
  },
  info: {
    bg: 'bg-slate-800',
    icon: <Info className="w-5 h-5 text-white shrink-0" />,
  },
};

function ToastNotification({ state, onClose }: { state: ToastState; onClose: () => void }) {
  if (!state.visible) return null;
  const cfg = toastConfig[state.type];

  return (
    <div className="fixed top-5 right-5 z-[200] animate-in slide-in-from-right fade-in duration-200">
      <div className={`${cfg.bg} text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 max-w-sm`}>
        {cfg.icon}
        <span className="text-sm font-medium">{state.message}</span>
        <button onClick={onClose} className="ml-2 text-white/70 hover:text-white transition-colors">
          <XCircle className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ─── Pagination Hook & Component ─────────────────────────────────────────────

export function usePagination<T>(items: T[], perPage: number = 5) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = items.slice((safePage - 1) * perPage, safePage * perPage);

  // Reset to page 1 when items change (e.g. after search)
  React.useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [items.length, totalPages]);

  const Pagination = (
    <PaginationControls
      page={safePage}
      totalPages={totalPages}
      total={items.length}
      perPage={perPage}
      onPageChange={setPage}
    />
  );

  return { paginatedItems, page: safePage, totalPages, Pagination, setPage };
}

function PaginationControls({
  page,
  totalPages,
  total,
  perPage,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  perPage: number;
  onPageChange: (p: number) => void;
}) {
  if (totalPages <= 1) return null;

  const start = (page - 1) * perPage + 1;
  const end = Math.min(page * perPage, total);

  return (
    <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 bg-slate-50/50">
      <p className="text-xs text-slate-500 font-medium">
        {start}–{end} sur {total} éléments
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(1)}
          disabled={page === 1}
          className="px-2 py-1 text-xs font-semibold rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          ««
        </button>
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page === 1}
          className="px-2 py-1 text-xs font-semibold rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          «
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1)
          .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
          .map((p, idx, arr) => (
            <React.Fragment key={p}>
              {idx > 0 && arr[idx - 1] !== p - 1 && (
                <span className="px-1 text-slate-400 text-xs">…</span>
              )}
              <button
                onClick={() => onPageChange(p)}
                className={`w-7 h-7 text-xs font-bold rounded-lg transition-colors ${
                  p === page
                    ? 'bg-uvci-green text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {p}
              </button>
            </React.Fragment>
          ))}
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page === totalPages}
          className="px-2 py-1 text-xs font-semibold rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          »
        </button>
        <button
          onClick={() => onPageChange(totalPages)}
          disabled={page === totalPages}
          className="px-2 py-1 text-xs font-semibold rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          »»
        </button>
      </div>
    </div>
  );
}
