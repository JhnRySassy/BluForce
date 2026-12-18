import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";

/** App-wide toasts and confirm dialogs, so any page can give feedback without its own state. */

type Tone = "success" | "error" | "info";
type ToastItem = { id: number; message: string; tone: Tone };
export type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  /** Red confirm button for destructive actions. */
  danger?: boolean;
};

type Api = {
  toast: (message: string, tone?: Tone) => void;
  confirm: (o: ConfirmOptions) => Promise<boolean>;
};
const Ctx = createContext<Api | null>(null);

const ICON = { success: CheckCircle2, error: XCircle, info: Info };

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [ask, setAsk] = useState<
    (ConfirmOptions & { resolve: (ok: boolean) => void }) | null
  >(null);
  const seq = useRef(0);

  const toast = useCallback((message: string, tone: Tone = "success") => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-3), { id, message, tone }]);
    setTimeout(
      () => setToasts((t) => t.filter((x) => x.id !== id)),
      tone === "error" ? 6000 : 3000,
    );
  }, []);
  const confirm = useCallback(
    (o: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setAsk({ ...o, resolve })),
    [],
  );
  const api = useMemo(() => ({ toast, confirm }), [toast, confirm]);
  const close = (ok: boolean) => {
    ask?.resolve(ok);
    setAsk(null);
  };

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => {
          const I = ICON[t.tone];
          return (
            <div key={t.id} className={`toast-item ${t.tone}`} role="status">
              <I size={18} aria-hidden />
              <span>{t.message}</span>
            </div>
          );
        })}
      </div>
      {ask && <ConfirmDialog ask={ask} onClose={close} />}
    </Ctx.Provider>
  );
}

function ConfirmDialog({
  ask,
  onClose,
}: {
  ask: ConfirmOptions;
  onClose: (ok: boolean) => void;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Destructive dialogs focus Cancel so a stray Enter can't confirm them.
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="modal-bg" onClick={() => onClose(false)}>
      <div
        className="modal confirm"
        role="alertdialog"
        aria-modal="true"
        aria-label={ask.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="confirm-head">
          <span className={`confirm-ico${ask.danger ? " danger" : ""}`}>
            <AlertTriangle size={20} aria-hidden />
          </span>
          <div>
            <h2>{ask.title}</h2>
            {ask.message && (
              <div className="mut confirm-msg">{ask.message}</div>
            )}
          </div>
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button
            ref={ask.danger ? btn : undefined}
            className="btn line"
            onClick={() => onClose(false)}
          >
            Cancel
          </button>
          <button
            ref={ask.danger ? undefined : btn}
            className={`btn ${ask.danger ? "danger-solid" : ""}`}
            onClick={() => onClose(true)}
          >
            {ask.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function useFeedback(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFeedback must be used inside <FeedbackProvider>");
  return v;
}
export const useToast = () => useFeedback().toast;
export const useConfirm = () => useFeedback().confirm;
