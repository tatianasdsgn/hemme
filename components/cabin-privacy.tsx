import { createContext, useContext, useEffect, useRef, useState } from "react";
import { call, cloud, type Snapshot } from "@/lib/cloud";
import { cabins } from "@/lib/hemme";
import {
  choiceText, emptyPrivacy, examplePrivacy, fieldChoices, fields, validPrivacy,
  zoneNames, zones, type Field, type Privacy, type PrivacyMap,
} from "@/lib/privacy";
import { KitDialog } from "./kit-dialog";
import styles from "./privacy.module.css";

const storageKey = "hemme:privacy:v1";
export function usePrivacy(preview: string | null, live: Snapshot & { refresh: () => Promise<void> }) {
  const [local, setLocal] = useState<PrivacyMap>({});
  const [sample, setSample] = useState(examplePrivacy);
  useEffect(() => {
    if (preview !== "" || cloud) return;
    function read() {
      try {
        const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? "{}");
        setLocal(Object.fromEntries(cabins.filter(c => validPrivacy(stored?.[c.id])).map(c => [c.id, stored[c.id]])));
      } catch { setLocal({}); }
    }
    read();
  }, [preview]);
  const values = preview ? sample : cloud ? live.privacy ?? {} : local;
  async function save(cabin: string, privacy: Privacy) {
    if (preview) setSample(previous => ({ ...previous, [cabin]: privacy }));
    else if (cloud) {
      await call("savePrivacy", { cabin, privacy });
      await live.refresh();
    } else {
      const next = { ...local, [cabin]: privacy };
      sessionStorage.setItem(storageKey, JSON.stringify(next));
      setLocal(next);
    }
  }
  return { values, save, demo: !!preview, unavailable: !preview && cloud && !live.privacy };
}
export const PrivacyContext = createContext<ReturnType<typeof usePrivacy> | null>(null);

export function ZoneIcon({ name }: { name: Field | "hidden" }) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {name === "hidden" && <path d="m3 3 18 18M9.8 5.3A10 10 0 0 1 12 5c6.3 0 10 7 10 7s-.9 1.8-2.9 3.7M6 6.5A17 17 0 0 0 2 12s3.7 7 10 7a10 10 0 0 0 5-1.3M10 10a3 3 0 0 0 4 4"/>}
    {name === "terrace" && <path d="M2 20h20M4 20v-9m16 9v-9M2 12h20M8 12v8m4-8v8m4-8v8M3 8l9-5 9 5"/>}
    {name === "tub" && <path d="M2 11h20M4 11v4a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-4M7 19v2m10-2v2M7 8c2-2-2-3 0-5m5 5c2-2-2-3 0-5m5 5c2-2-2-3 0-5"/>}
    {name === "bedroom" && <path d="M3 18V6h18v12M3 15h18M3 12h18m-15 0V9h5v3m2 0V9h5v3M3 18v1m18-1v1"/>}
    {name === "yard" && <path d="M3 20V9l3-3 3 3v11m0-11 3-3 3 3v11m0-11 3-3 3 3v11M2 13h20M2 18h20"/>}
  </svg>;
}
const sight = "Что видно из соседних домиков и с общих дорожек";
export function GuestPrivacy({ value = emptyPrivacy, preview = false }: { value?: Privacy; preview?: boolean }) {
  return (
    <section className={styles.summary} aria-label={preview ? "Как увидит гость" : "Приватность"}>
      <strong>{preview ? "Как увидит гость" : "Приватность"}</strong>
      <p>{sight}</p>
      <dl>{fields.map(field => <div key={field}>
        <dt><ZoneIcon name={field}/>{zoneNames[field]}</dt>
        <dd data-private={value[field] === "private"}>{choiceText(field, value[field])}</dd>
      </div>)}</dl>
      {value.yard === "private" && <p>На участке нет общих зон и проходных дорожек.</p>}
      {!preview && <small>{fields.every(f => value[f] === "unknown") ? "Владелец ещё не указал условия" : "По данным владельца"}</small>}
    </section>
  );
}

export function PrivacyControl({ cabin }: { cabin: string }) {
  const context = useContext(PrivacyContext)!;
  const { values, demo, unavailable } = context;
  const [open, setOpen] = useState(() => demo && typeof window !== "undefined" && location.hash === "#admin/single/privacy");
  const [draft, setDraft] = useState(values[cabin] ?? emptyPrivacy);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const name = cabins.find(c => c.id === cabin)?.name;
  function close() {
    if (saving) return;
    setOpen(false);
    if (demo && location.hash === "#admin/single/privacy") location.replace("#admin/single");
    trigger.current?.focus({ preventScroll: true });
  }
  async function submit() {
    if (saving || unavailable) return;
    setSaving(true);
    setError(false);
    try {
      await context.save(cabin, draft);
      setSaved(true);
    } catch { setError(true); }
    finally { setSaving(false); }
  }
  return <>
    <button ref={trigger} type="button" className={styles.open} aria-haspopup="dialog" onClick={() => {
      setDraft(values[cabin] ?? emptyPrivacy);
      setSaved(false);
      setError(false);
      setOpen(true);
    }}><ZoneIcon name="hidden"/>Приватность</button>
    {open && <KitDialog title="Приватность" variant={styles.sheet} close={close}>
      <div className={styles.scroll}>
        <h3>{name}</h3>
        {unavailable ? <p role="alert">Не удалось загрузить условия. Обновите страницу, чтобы повторить.</p>
          : saved ? <p role="status">{demo ? "Сохранено в примере до обновления страницы." : "Условия сохранены."}</p>
          : <>
            <p>Что видно из соседних домиков или с общих дорожек?</p>
            {fields.map(field =>
              <label key={field} className={styles.field}>
                <span><ZoneIcon name={field}/>{zoneNames[field]}</span>
                <span className={styles.select}><select aria-label={zoneNames[field]} disabled={saving} value={draft[field]}
                  onChange={e => {
                    setError(false);
                    setDraft({ ...draft, [field]: e.target.value });
                  }}>
                  {fieldChoices(field).map(choice => <option key={choice} value={choice}>{choiceText(field, choice)}</option>)}
                </select></span>
              </label>)}
            <p>Участок считается отдельным, если на нём нет общих зон и проходных дорожек.</p>
          </>}
        {!unavailable && <GuestPrivacy value={draft} preview/>}
      </div>
      {error && <p role="alert">Не удалось сохранить. Проверьте подключение и попробуйте ещё раз.</p>}
      {saved ? <a className="primary" href={"#home/" + cabin}>Открыть карточку гостя</a>
        : !unavailable && <button type="button" className="primary" onClick={submit} disabled={saving}>
          {saving ? "Сохраняем…" : "Сохранить"}
        </button>}
    </KitDialog>}
  </>;
}

export type PrivacySource = PrivacyMap | "loading" | "error";

export function PrivacyFilters({ values, selected, change }: {
  values: PrivacySource; selected: Field[]; change: (next: Field[]) => void;
}) {
  const missing = typeof values !== "string" && selected.some(field => !Object.values(values).some(
    cabin => cabin && cabin[field] !== "unknown"
  ));
  function toggle(field: Field) {
    change(selected.includes(field) ? selected.filter(f => f !== field) : [...selected, field]);
  }
  return <div role="group" aria-label="Приватность" className={styles.filters}>
    <div className="filter-caption"><h3>Приватность</h3>
      <small>{selected.length ? "Выбрано · " + selected.length : "Любая"}</small>
    </div>
    <p aria-live="polite">{values === "loading" ? "Загружаем условия приватности…" :
      values === "error" ? "Не удалось загрузить условия. Обновите страницу." :
      missing ? "Владельцы пока не указали эти условия. Снимите выбор, чтобы увидеть домики." :
      "Что не должно быть видно из соседних домиков и с общих дорожек?"}</p>
    <div className={styles.zones}>{zones.map(field =>
      <button key={field} type="button" aria-pressed={selected.includes(field)} onClick={() => toggle(field)}>
        <ZoneIcon name={field}/>{zoneNames[field]}
      </button>)}
    </div>
    <button className={styles.yard} type="button" role="switch" aria-label="Отдельный участок"
      aria-checked={selected.includes("yard")} onClick={() => toggle("yard")}>
      <span>Отдельный участок<small>Без общих зон и проходных дорожек</small></span>
      <i aria-hidden="true"/>
    </button>
  </div>;
}
