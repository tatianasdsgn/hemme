import { useState } from "react";
import { KitDialog } from "./kit-dialog";
import { filterGroups, type SearchFilters } from "@/lib/search-filters";

export function FilterPanel({
  value,
  anchor,
  close,
  apply,
}: {
  value: SearchFilters;
  anchor: HTMLButtonElement | null;
  close: () => void;
  apply: (next: SearchFilters) => void;
}) {
  const [draft, setDraft] = useState<SearchFilters>(value);
  return (
    <KitDialog
      title="Фильтры"
      close={close}
      anchor={anchor}
      variant="filter-panel"
    >
      <div className="filter-groups">
        {filterGroups.map((group) => (
          <div role="group" aria-label={group.title} key={group.id}>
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
        ))}
      </div>
      <div className="filter-actions">
        <button type="button" onClick={() => apply({})}>
          Сбросить
        </button>
        <button type="button" onClick={() => apply(draft)}>
          Показать варианты
        </button>
      </div>
    </KitDialog>
  );
}
