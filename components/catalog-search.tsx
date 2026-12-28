"use client";

import { CabinPhoto } from "./cabin-photo";
import { useLayoutEffect, useState } from "react";
import { useSearchMotion } from "./use-search-motion";
import { datesText, guestsText, type Trip } from "@/lib/hemme";
import { Icon } from "./cabin-card";
import { Yola } from "./cabin-assistant";
import { KitDialog } from "./kit-dialog";
import styles from "./catalog-search.module.css";

const places = [
  ["Ленинградская область", "Все варианты в регионе"],
  ["Приозерский район", "Озёра и террасы"],
  ["Выборгский район", "Сосновый лес"],
  ["Карельский перешеек", "Берег Вуоксы"],
];

type Picker = "filters" | "dates" | "guests";
type Props = {
  trip: Trip;
  query: string;
  setQuery: (text: string) => void;
  onSearch: (text: string, reveal?: boolean) => void;
  filterCount: number;
  sheet: string | null;
  openSheet: (which: Picker, anchor: HTMLButtonElement) => void;
};

export function CatalogSearch({
  trip, query, setQuery, onSearch, filterCount, sheet, openSheet,
}: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState("");
  const { form, bar, compact } = useSearchMotion(Boolean(anchor || sheet));

  // На медленном соединении гость может ввести запрос до гидратации.
  useLayoutEffect(() => {
    const typed = form.current?.querySelector("input")?.value;
    if (typed) setQuery(typed);
  }, [form, setQuery]);

  function showPlaces(target: HTMLElement) {
    setDraft(query);
    setAnchor(target);
  }
  function find(text: string, reveal = true) {
    setAnchor(null);
    onSearch(text, reveal);
  }

  const dateLabel = datesText(trip.start, trip.end);
  const guestLabel = guestsText(trip);
  const count = filterCount ? " · " + filterCount : "";
  const inputLabel = "Расположение или домик";

  return (
    <>
      <header id="home" className="hero">
        <div className="hero-picture">
          <CabinPhoto name="cover" alt="" fill sizes="(max-width: 1248px) 100vw, 1248px"
            loading="eager" fetchPriority="high" />
        </div>
        <a href="#home" className="logo" aria-label="Hemme — на главную">
          <img alt="Hemme" src="/hemme/logo-light.svg" />
        </a>
        <form
          ref={form}
          className={"search-form " + styles.full}
          inert={compact}
          aria-hidden={compact}
          onSubmit={(e) => {
            e.preventDefault();
            find(query);
          }}
        >
          <div className="row search-tools" key={compact ? "folded" : "open"}>
            <p className="hero-title">Домики на природе</p>
            <a className="pill assistant-entry" href="#assistant">
              <Yola />
              ИИ-помощник
            </a>
            <button
              type="button"
              className="filter-button"
              data-source
              aria-haspopup="dialog"
              aria-expanded={sheet === "filters"}
              onClick={(e) => openSheet("filters", e.currentTarget)}
            >
              <Icon name="filters" />
              Фильтры{count}
            </button>
          </div>
          <label className="pill field" data-source>
            <Icon name="search" />
            <input
              aria-label={compact ? undefined : inputLabel}
              aria-haspopup="dialog"
              aria-expanded={!!anchor && !compact}
              onClick={(e) => showPlaces(e.currentTarget.parentElement!)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  showPlaces(e.currentTarget.parentElement!);
                }
              }}
              placeholder="Ленинградская область"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="search-row">
            <button
              type="button"
              className="pill field"
              data-source
              onClick={(e) => openSheet("dates", e.currentTarget)}
            >
              <Icon name="calendar" />
              <span>{dateLabel}</span>
            </button>
            <button
              type="button"
              className="pill field"
              data-source
              onClick={(e) => openSheet("guests", e.currentTarget)}
            >
              <Icon name="guests" />
              <span className={trip.children ? "with-children" : undefined}>
                {guestLabel}
              </span>
            </button>
          </div>
          <button className="primary find">Найти</button>
        </form>
      </header>

      <div
        ref={bar}
        className={styles.bar}
        role="group"
        aria-label="Быстрый поиск"
        aria-hidden={!compact}
        inert={!compact}
      >
        <button
          type="button"
          aria-label={"Фильтры" + count}
          title={"Фильтры" + count}
          aria-haspopup="dialog"
          aria-expanded={sheet === "filters"}
          onClick={(e) => openSheet("filters", e.currentTarget)}
        >
          <Icon name="filters" />
          {filterCount > 0 && <span className={styles.badge}>{filterCount}</span>}
        </button>
        <button
          type="button"
          aria-label={compact ? inputLabel : undefined}
          title="Поиск и Ёла"
          aria-description="Поиск по региону, названию домика или переход к Ёле"
          aria-haspopup="dialog"
          aria-expanded={!!anchor}
          onClick={(e) => showPlaces(e.currentTarget)}
        >
          <Icon name="search" />
        </button>
        <button
          type="button"
          aria-label={"Даты поездки, " + dateLabel}
          data-quick
          title={dateLabel}
          aria-haspopup="dialog"
          aria-expanded={sheet === "dates"}
          onClick={(e) => openSheet("dates", e.currentTarget)}
        >
          <Icon name="calendar" />
        </button>
        <button
          type="button"
          aria-label={"Гости, " + guestLabel}
          data-quick
          title={guestLabel}
          aria-haspopup="dialog"
          aria-expanded={sheet === "guests"}
          onClick={(e) => openSheet("guests", e.currentTarget)}
        >
          <Icon name="guests" />
        </button>
      </div>

      {anchor && (
        <KitDialog
          title={compact ? "Поиск" : "Расположение"}
          close={() => setAnchor(null)}
          anchor={anchor}
          variant={styles.popup}
        >
          <form
            className={styles.quick}
            onSubmit={(e) => {
              e.preventDefault();
              find(draft);
            }}
          >
            <label className="pill field">
              <Icon name="search" />
              <input
                data-autofocus
                type="search"
                enterKeyHint="search"
                aria-label="Регион или название домика"
                placeholder="Регион или домик"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    setAnchor(null);
                  }
                }}
              />
            </label>
            <button className="primary">Найти</button>
          </form>
          {compact && (
            <a className={styles.yola} href="#assistant">
              <Yola />
              <span>Спросить Ёлу<small>Подобрать домик по описанию</small></span>
              <Icon name="chevron" />
            </a>
          )}
          <div className="place-choices">
            {places.map(([place, caption]) => (
              <button
                key={place}
                type="button"
                className="kit-history-link"
                onClick={() => find(place, compact)}
              >
                <span>
                  {place}
                  <small>{caption}</small>
                </span>
                <Icon name="chevron" />
              </button>
            ))}
          </div>
        </KitDialog>
      )}
    </>
  );
}
