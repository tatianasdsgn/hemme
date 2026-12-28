import { cabinCount } from "@/lib/selections";
import { PrivacyFilters, type PrivacySource } from "./cabin-privacy";
import { Fragment, useState } from "react";
import { KitDialog } from "./kit-dialog";
import { filterGroups, type SearchFilters } from "@/lib/search-filters";

export function FilterPanel({
  value,
  privacy,
  count,
  anchor,
  close,
  apply,
}: {
  value: SearchFilters;
  privacy: PrivacySource;
  count: (filters: SearchFilters) => number;
  anchor: HTMLButtonElement | null;
  close: () => void;
  apply: (next: SearchFilters) => void;
}) {
  const [draft, setDraft] = useState<SearchFilters>(value);
  const total = !draft.privacy?.length ? null : typeof privacy === "string" ? privacy : count(draft);
  const label = total === null ? "Показать варианты" :
    total === "loading" ? "Проверяем…" :
    total === "error" ? "Нет данных" :
    total === 0 ? "Нет вариантов" : "Показать " + cabinCount(total);
  return (
    <KitDialog
      title="Фильтры"
      close={close}
      anchor={anchor}
      variant="filter-panel"
    >
      <div className="filter-groups">
        {filterGroups.map((group) => (
          <Fragment key={group.id}>
            <div role="group" aria-label={group.title}>
              <div className="filter-caption">
                <h3>{group.title}</h3>
                <small>{draft[group.id] || group.any}</small>
              </div>
              <div className="filter-options">
                {[group.any, ...group.options].map((label, index) => {
                  const selected =
                    index === 0 ? !draft[group.id] : draft[group.id] === label;
                  return (
                    <button
                      type="button"
                      key={label}
                      aria-pressed={selected}
                      className={
                        selected && index > 0 ? "is-selected" : undefined
                      }
                      onClick={() => {
                        const next = { ...draft };
                        if (!index || selected) delete next[group.id];
                        else next[group.id] = label;
                        setDraft(next);
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            {group.id === "type" && <PrivacyFilters values={privacy} selected={draft.privacy ?? []} change={privacy => {
              const next = { ...draft };
              if (privacy.length) next.privacy = privacy;
              else delete next.privacy;
              setDraft(next);
            }}/>}
          </Fragment>
        ))}
      </div>
      <div className="filter-actions">
        <button type="button" onClick={() => apply({})}>
          Сбросить
        </button>
        <button type="button" disabled={total === 0 || typeof total === "string"} onClick={() => apply(draft)}>
          <span aria-live="polite">{label}</span>
        </button>
      </div>
    </KitDialog>
  );
}
