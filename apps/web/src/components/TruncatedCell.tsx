import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type TooltipPosition = {
  left: number;
  top: number;
};

type TruncatedCellProps = {
  children: ReactNode;
  tooltip?: string;
  className?: string;
  contentClassName?: string;
  delayMs?: number;
  overlayEllipsis?: boolean;
};

function joinClasses(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/**
 * Keeps table content on one line and shows a custom hover tooltip
 * only when the rendered content actually overflows its container.
 */
export function TruncatedCell({
  children,
  tooltip,
  className,
  contentClassName,
  delayMs = 500,
  overlayEllipsis = false,
}: TruncatedCellProps) {
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const contentRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLSpanElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState<TooltipPosition | null>(null);

  const tooltipLabel = useMemo(() => tooltip?.trim() ?? "", [tooltip]);

  function clearTimer() {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function hideTooltip() {
    clearTimer();
    setVisible(false);
    setPosition(null);
  }

  function updateOverflow() {
    const element = anchorRef.current;
    const content = contentRef.current;
    if (!element || !content) return false;
    const nextOverflowing =
      content.scrollWidth - element.clientWidth > 1 ||
      content.scrollHeight - element.clientHeight > 1 ||
      content.getBoundingClientRect().width - element.getBoundingClientRect().width > 1;
    setOverflowing(nextOverflowing);
    return nextOverflowing;
  }

  function updatePosition() {
    const element = anchorRef.current;
    const tip = tooltipRef.current;
    if (!element || !tip) return;

    const rect = element.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const margin = 8;
    const centeredLeft = rect.left + rect.width / 2 - tipRect.width / 2;
    const maxLeft = window.innerWidth - tipRect.width - margin;
    const left = Math.max(margin, Math.min(centeredLeft, maxLeft));
    const belowTop = rect.bottom + 6;
    const aboveTop = rect.top - tipRect.height - 6;
    const top =
      belowTop + tipRect.height + margin <= window.innerHeight || aboveTop < margin
        ? belowTop
        : aboveTop;

    setPosition({ left, top });
  }

  function onPointerEnter() {
    if (!tooltipLabel) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      if (updateOverflow()) {
        setVisible(true);
      }
      timerRef.current = null;
    }, delayMs);
  }

  useLayoutEffect(() => {
    updateOverflow();
  }, [children, tooltipLabel, className, contentClassName, overlayEllipsis]);

  useEffect(() => {
    const element = anchorRef.current;
    if (!element) return;

    const resizeObserver = new ResizeObserver(() => {
      const nextOverflowing = updateOverflow();
      if (!nextOverflowing) {
        hideTooltip();
      }
    });

    resizeObserver.observe(element);
    return () => resizeObserver.disconnect();
  }, [children, tooltipLabel]);

  useEffect(() => () => clearTimer(), []);

  useEffect(() => {
    if (!visible) return;
    updatePosition();

    function onWindowChange() {
      hideTooltip();
    }

    window.addEventListener("scroll", onWindowChange, true);
    window.addEventListener("resize", onWindowChange);
    return () => {
      window.removeEventListener("scroll", onWindowChange, true);
      window.removeEventListener("resize", onWindowChange);
    };
  }, [visible]);

  useLayoutEffect(() => {
    if (!visible) return;
    updatePosition();
  }, [visible, children, tooltipLabel]);

  const tooltipNode =
    visible && tooltipLabel
      ? createPortal(
          <span
            ref={tooltipRef}
            role="tooltip"
            className="pointer-events-none fixed z-50 max-w-sm whitespace-normal rounded border border-outline-variant bg-surface px-2 py-1 text-xs font-medium text-on-surface shadow-md"
            style={
              {
                left: position?.left ?? 0,
                top: position?.top ?? 0,
                visibility: position ? "visible" : "hidden",
              } satisfies CSSProperties
            }
          >
            {tooltipLabel}
          </span>,
          document.body,
        )
      : null;

  return (
    <>
      <span
        ref={anchorRef}
        className={joinClasses(
          "relative block min-w-0 overflow-hidden whitespace-nowrap",
          className,
        )}
        onPointerEnter={onPointerEnter}
        onPointerLeave={hideTooltip}
        onPointerDown={hideTooltip}
      >
        <span
          ref={contentRef}
          className={joinClasses(
            "block min-w-0 overflow-hidden text-ellipsis",
            contentClassName,
          )}
        >
          {children}
        </span>
        {overlayEllipsis && overflowing ? (
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 right-0 flex h-full items-center pl-1 text-on-surface"
          >
            ...
          </span>
        ) : null}
      </span>
      {tooltipNode}
    </>
  );
}
