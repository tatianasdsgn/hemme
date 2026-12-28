import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { cabins, type Cabin } from "@/lib/hemme";
import { zoneNames, type PrivacyMap } from "@/lib/privacy";
import type { SearchFilters } from "@/lib/search-filters";
import {
  cabinCount, inTheme, readLists, sampleLists, themes, toggleId, validIds, type Selection,
} from "@/lib/selections";
import { KitDialog } from "./kit-dialog";
import { ShareSelection } from "./share-selection";
import styles from "./selections.module.css";

type Editor = { mode: "choose"; cabin: Cabin } | { mode: "edit"; list: Selection };
const blank: Selection = { id: "", name: "", ids: [] };
const favoriteKey = "hemme:favorites:v1";

export function useFavorites(preview: string | null, user: string | undefined, route: string) {
  const key = "hemme:lists:v1:" + (user ?? "guest");
  const [stored, setStored] = useState<{ key: string; favorites: string[]; lists: Selection[] }>({ key: "", favorites: [], lists: [] });
  const [editor, setEditor] = useState<Editor | null>(null);
  const [error, setError] = useState("");
  const favorites = stored.favorites;
  const lists = stored.key === key ? stored.lists : [];
  useEffect(() => {
    setEditor(null);
    setError("");
  }, [key, route]);
  useEffect(() => {
    if (preview === null) return;
    if (preview) {
      setStored({ key, favorites: ["pine", "forest"], lists: sampleLists });
      return;
    }
    function read() {
      try {
        const favorites = validIds(JSON.parse(localStorage.getItem(favoriteKey) ?? "[]"));
        const lists = readLists(JSON.parse(localStorage.getItem(key) ?? "[]"), favorites);
        setStored({ key, favorites, lists });
      } catch { setError("Не удалось загрузить избранное в браузере."); }
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, [key, preview]);

  function save(nextLists: Selection[], ids = favorites) {
    const next = [...new Set([...ids, ...nextLists.flatMap(item => item.ids)])];
    try {
      if (!preview) {
        localStorage.setItem(favoriteKey, JSON.stringify(next));
        localStorage.setItem(key, JSON.stringify(nextLists));
      }
      setStored({ key, lists: nextLists, favorites: next });
      setEditor(null);
      setError("");
      return true;
    } catch {
      setError("Не удалось сохранить избранное. Проверьте настройки браузера.");
      return false;
    }
  }
  function toggle(cabin: Cabin) {
    if (lists.length) setEditor({ mode: "choose", cabin });
    else save(lists, toggleId(favorites, cabin.id));
  }
  function edit(list = blank) {
    setEditor({ mode: "edit", list });
  }
  const modal = editor && (
    <SelectionEditor
      editor={editor} lists={lists} favorites={favorites} save={save} error={error}
      close={() => { setEditor(null); setError(""); }}
    />
  );
  return { favorites, lists, toggle, edit, modal, error: editor ? "" : error };
}

function SelectionEditor({ editor, lists, favorites, save, error, close }: {
  editor: Editor;
  lists: Selection[];
  favorites: string[];
  save: (next: Selection[], ids?: string[]) => boolean;
  close: () => void;
  error: string;
}) {
  const cabin = editor.mode === "choose" ? editor.cabin : null;
  const [list, setList] = useState(editor.mode === "edit" ? editor.list : blank);
  const [create, setCreate] = useState(false);
  const [remove, setRemove] = useState(false);
  const [selected, setSelected] = useState(lists.filter(l => cabin && l.ids.includes(cabin.id)).map(l => l.id));
  const duplicate = lists.some(l => l.id !== list.id && l.name.toLocaleLowerCase("ru") === list.name.trim().toLocaleLowerCase("ru"));
  const choosing = cabin && !create;
  function assign(deleteFavorite = false) {
    if (!cabin) return;
    const next = lists.map(l => {
      const ids = l.ids.filter(id => id !== cabin.id);
      return { ...l, ids: !deleteFavorite && selected.includes(l.id) ? [...ids, cabin.id] : ids };
    });
    if (create && !deleteFavorite) next.push({ ...list, name: list.name.trim(), id: crypto.randomUUID() });
    save(next, deleteFavorite ? favorites.filter(id => id !== cabin.id) : [...favorites, cabin.id]);
  }
  function submit() {
    if (cabin) return assign();
    const next = { ...list, name: list.name.trim() };
    if (list.id) save(lists.map(l => l.id === list.id ? next : l));
    else save([...lists, { ...next, id: crypto.randomUUID() }]);
  }
  function closePanel() {
    if (remove) setRemove(false);
    else if (create) setCreate(false);
    else close();
  }
  return <KitDialog title={remove ? "Удалить подборку?" : choosing ? "В подборку" : list.id ? "Изменить подборку" : "Новая подборка"}
    variant={styles.sheet} close={closePanel} actionLabel={create || remove ? "Назад" : "Закрыть"}>
    {remove ? <>
      <p>«{list.name}» исчезнет из подборок. Домики останутся в избранном.</p>
      <button className="primary" onClick={() => {
        if (save(lists.filter(l => l.id !== list.id))) location.hash = "favorites";
      }}>Удалить</button>
    </> : <>
      <div className={styles.scroll}>
        {choosing ? <>
          <h3>{cabin.name}</h3>
          <div className="row"><strong>Мои подборки</strong>
            <button className={styles.action} onClick={() => { setCreate(true); setList({ ...blank, ids: [cabin.id] }); }}>+ Создать</button>
          </div>
          {lists.map(l => <Choice key={l.id} label={l.name} subtitle={cabinCount(l.ids.length)} photo={cover(l)}
            checked={selected.includes(l.id)} toggle={() => setSelected(toggleId(selected, l.id))}/>)}
          <p className="muted">Можно выбрать несколько. Без подборки домик останется в избранном.</p>
          {favorites.includes(cabin.id) && <button className={styles.action} onClick={() => assign(true)}>Убрать из избранного</button>}
        </> : <>
          <label className="kit-field">Название
            <input data-autofocus maxLength={48} value={list.name} placeholder="Например, Вдвоём"
              onChange={e => setList({ ...list, name: e.target.value })}/>
          </label>
          {duplicate && <p role="alert">Такая подборка уже есть. Выберите другое название.</p>}
          <h3>Домики</h3>
          {cabins.map(c => <Choice key={c.id} label={c.name} subtitle={c.location} photo={c.id}
            checked={list.ids.includes(c.id)} disabled={c.id === cabin?.id}
            toggle={() => setList({ ...list, ids: toggleId(list.ids, c.id) })}/>)}
          <p className="muted">Выбранные домики появятся в избранном. Подборки останутся в этом браузере.</p>
          {list.id && <button className={styles.action} onClick={() => setRemove(true)}>Удалить подборку</button>}
        </>}
      </div>
      <button className="primary" disabled={!choosing && (!list.name.trim() || duplicate)} onClick={submit}>
        {choosing || list.id ? "Сохранить" : "Создать подборку"}
      </button>
    </>}
    {error && <p role="alert">{error}</p>}
  </KitDialog>;
}

function Choice({ photo, label, subtitle, checked, toggle, disabled }: {
  photo: string; label: string; subtitle: string; checked: boolean; toggle: () => void; disabled?: boolean;
}) {
  return <label className={styles.choice}>
    <Image src={"/hemme/" + photo + ".png"} alt="" width={52} height={52}/>
    <span>{label}<small>{subtitle}</small></span>
    <input type="checkbox" aria-label={label} checked={checked} onChange={toggle} disabled={disabled}/>
  </label>;
}
function cover(list: Selection) {
  return list.id === "couple" && list.ids.includes("forest") ? "cover" : list.ids[0] ?? "cover";
}
function Tile({ photo, name, count }: { photo: string; name: string; count: number }) {
  return <>
    <Image src={"/hemme/" + photo + ".png"} alt="" fill sizes="(max-width: 699px) 45vw, (max-width: 1279px) 46vw, 612px"/>
    <span>{name}<small>{cabinCount(count)}</small></span>
  </>;
}

export function Favorites({ current, store, card }: {
  current?: Selection; store: ReturnType<typeof useFavorites>; card: (c: Cabin) => ReactNode;
}) {
  const { favorites, lists, edit } = store;
  const ids = current?.ids ?? favorites;
  return <>
    {current ? <>
      <div className="row">
        <a className={styles.action} href="#favorites">‹ Все подборки</a>
        <button className={styles.action} onClick={() => edit(current)}>Изменить</button>
      </div>
      <h1 className={styles.title}>{current.name}</h1>
    </> : <>
      <h1>Избранное</h1>
      <div className="row"><h2 className={styles.label}>Мои подборки</h2>
        <button className={styles.action} aria-label="Создать подборку" onClick={() => edit()}>+ Создать</button>
      </div>
      {lists.length ? <div className={styles.tiles}>
        {lists.map(l => <a key={l.id} href={"#favorites/" + l.id}><Tile photo={cover(l)} name={l.name} count={l.ids.length}/></a>)}
      </div> : <p className="muted">Соберите варианты для поездки в одну подборку.</p>}
      <h2 className={styles.label}>Все домики <span>{favorites.length}</span></h2>
    </>}
    {ids.length ? <>
      <div className="card-grid">{cabins.filter(c => ids.includes(c.id)).map(card)}</div>
      <ShareSelection key={current?.id ?? "all"} ids={ids}/>
    </> : <section className="panel">
      <h3>Здесь пока пусто</h3>
      {current ? <button className={styles.action} onClick={() => edit(current)}>Добавить домики</button>
        : <a className={styles.action} href="#home">Выбрать домик</a>}
    </section>}
  </>;
}

export function Themes({ values, filter, change }: {
  values: PrivacyMap; filter: SearchFilters; change: (next: SearchFilters) => void;
}) {
  if (filter.theme || filter.privacy?.length) return (
    <div className={styles.tags}>
      {filter.theme && <button onClick={() => {
        const next = { ...filter };
        delete next.theme;
        change(next);
      }}>{filter.theme} ×</button>}
      {filter.privacy?.map(f => <button key={f} onClick={() => {
        const next = { ...filter, privacy: filter.privacy?.filter(field => field !== f) };
        if (!next.privacy?.length) delete next.privacy;
        change(next);
      }}>{f === "yard" ? "Отдельный участок" : zoneNames[f] + " скрыта"} ×</button>)}
    </div>
  );
  return <section className={styles.themes} aria-label="Подборки Hemme">
    <h2 className={styles.label}>Подборки Hemme</h2>
    <div className={styles.tiles}>
      {themes.map(title => {
        const theme = title === "Своим кругом" && !cabins.some(c => values[c.id]?.yard === "private")
          ? "С питомцем" : title;
        const matches = cabins.filter(c => inTheme(c.id, theme, values[c.id]));
        return matches.length ? <button key={theme} onClick={() => change({ ...filter, theme })}>
          <Tile photo={theme === "У воды" ? "rock" : matches[0].id} name={theme} count={matches.length}/>
        </button> : null;
      })}
    </div>
  </section>;
}
