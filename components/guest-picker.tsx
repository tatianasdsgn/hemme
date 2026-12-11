import { useRef, useState, type FormEvent } from "react";
import { type Trip } from "@/lib/hemme";
import { KitDialog } from "./kit-dialog";

// Guest counts are stored in PostgreSQL integer columns.
const maxCount = 2_147_483_647;

function GuestCountField({
  name,
  label,
  initial,
  choices,
}: {
  name: "adults" | "children";
  label: string;
  initial: number;
  choices: number[];
}) {
  const [mode, setMode] = useState(
    choices.includes(initial) ? "preset" : "custom",
  );
  const [value, setValue] = useState(String(initial));

  return (
    <div className="guest-choices" role="group" aria-label={label}>
      <h3>{label}</h3>
      <div>
        {choices.map((count) => (
          <button
            key={count}
            type="button"
            aria-pressed={mode === "preset" && value === String(count)}
            onClick={() => {
              setMode("preset");
              setValue(String(count));
            }}
          >
            {count}
          </button>
        ))}
        {mode !== "preset" ? (
          <input
            type="number"
            inputMode="numeric"
            name={name}
            aria-label={label}
            min={choices[0]}
            max={maxCount}
            step={1}
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            autoFocus={mode === "editing"}
          />
        ) : (
          <>
            <input type="hidden" name={name} value={value} />
            <button
              type="button"
              aria-label={`Ещё: ${label.toLowerCase()}`}
              onClick={() => {
                setValue(String(choices[choices.length - 1] + 1));
                setMode("editing");
              }}
            >
              Ещё
            </button>
          </>
        )}
      </div>
    </div>
  );
}

type Counts = Pick<Trip, "adults" | "children">;

export function GuestPicker({
  trip,
  anchor,
  close,
  apply,
}: {
  trip: Counts;
  anchor: HTMLElement | null;
  close: () => void;
  apply: (counts: Counts) => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    apply({
      adults: Number(fields.get("adults")),
      children: Number(fields.get("children")),
    });
  }
  return (
    <KitDialog
      title="Гости"
      anchor={anchor}
      close={close}
      actionLabel="Готово"
      action={() => form.current?.requestSubmit()}
    >
      <form className="guest-count-form" ref={form} onSubmit={submit}>
        <GuestCountField
          name="adults"
          label="Взрослые"
          initial={trip.adults}
          choices={[1, 2, 3, 4]}
        />
        <GuestCountField
          name="children"
          label="Дети"
          initial={trip.children}
          choices={[0, 1, 2]}
        />
        <button type="submit" hidden>
          Готово
        </button>
      </form>
    </KitDialog>
  );
}
