import { IconArrowLeft } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useBackNavigation } from "./backNavigation";

type AppTitleProps = {
  title: string;
  count?: number | null;
  /** Optional chip next to the title (e.g. order status). No extra label. */
  badge?: ReactNode;
};

function TitleLabel({
  title,
  count,
  badge,
}: {
  title: string;
  count?: number | null;
  badge?: ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="flex min-w-0 items-baseline gap-2">
        <span className="min-w-0 truncate text-lg leading-6 font-semibold text-on-surface">
          {title}
        </span>
        {count != null ? (
          <span className="shrink-0 text-sm font-semibold text-on-surface-variant">
            [{count}]
          </span>
        ) : null}
      </span>
      {badge ? <span className="shrink-0">{badge}</span> : null}
    </span>
  );
}

/** Optionsleiste title block: optional Zurück, title with optional LP count / badge. */
export function AppTitle({ title, count, badge }: AppTitleProps) {
  const { canGoBack, goBack } = useBackNavigation();
  const backLabel =
    count != null ? `Zurück: ${title} [${count}]` : `Zurück: ${title}`;

  return (
    <div className="flex w-80 shrink-0 items-center">
      {canGoBack ? (
        <h1 className="min-w-0 max-w-full">
          <button
            type="button"
            aria-label={backLabel}
            title="Zurück"
            onClick={goBack}
            className="group flex max-w-full min-w-0 items-center gap-1.5 rounded text-left transition-colors hover:bg-surface-container-low"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center text-on-surface-variant group-hover:text-on-surface">
              <IconArrowLeft size={18} stroke={1.75} />
            </span>
            <TitleLabel title={title} count={count} badge={badge} />
          </button>
        </h1>
      ) : (
        <h1 className="min-w-0 max-w-full">
          <TitleLabel title={title} count={count} badge={badge} />
        </h1>
      )}
    </div>
  );
}
