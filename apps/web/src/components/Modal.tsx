import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type AnimationEvent,
  type ReactNode,
} from "react";

const EXIT_FALLBACK_MS = 280;

const ModalCloseContext = createContext<(() => void) | null>(null);

/** Close the nearest Modal (runs exit animation first). */
export function useModalClose(): () => void {
  const close = useContext(ModalCloseContext);
  if (!close) {
    throw new Error("useModalClose must be used inside Modal");
  }
  return close;
}

type ModalProps = {
  onClose: () => void;
  children: ReactNode;
  /** Prefer labelledBy for titled dialogs; otherwise pass label. */
  labelledBy?: string;
  label?: string;
  /** Extra classes on the centered content layer (animated). */
  contentClassName?: string;
  /** Extra classes on the full-screen overlay. */
  className?: string;
};

/**
 * Centered modal shell: fade/slide in from left, out to the right.
 * Callers may unmount after `onClose`; exit animation runs first.
 */
export function Modal(props: ModalProps) {
  const {
    onClose,
    children,
    labelledBy,
    label,
    contentClassName = "",
    className = "",
  } = props;
  const [exiting, setExiting] = useState(false);
  const closedRef = useRef(false);
  const fallbackTimerRef = useRef<number | null>(null);

  const finishClose = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    if (fallbackTimerRef.current != null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    onClose();
  }, [onClose]);

  const requestClose = useCallback(() => {
    if (exiting || closedRef.current) return;
    setExiting(true);
    fallbackTimerRef.current = window.setTimeout(() => {
      finishClose();
    }, EXIT_FALLBACK_MS);
  }, [exiting, finishClose]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") requestClose();
    }
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (fallbackTimerRef.current != null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
    };
  }, [requestClose]);

  function onContentAnimationEnd(event: AnimationEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (!exiting) return;
    finishClose();
  }

  const stateClass = exiting ? "is-exiting" : "";

  return (
    <ModalCloseContext.Provider value={requestClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : label}
        className={[
          "modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-on-surface/70 p-4",
          stateClass,
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={requestClose}
      >
        <div
          className={["modal-content", stateClass, contentClassName]
            .filter(Boolean)
            .join(" ")}
          onClick={(event) => event.stopPropagation()}
          onAnimationEnd={onContentAnimationEnd}
        >
          {children}
        </div>
      </div>
    </ModalCloseContext.Provider>
  );
}
