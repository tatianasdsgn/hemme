import { dateKey, type Trip } from "@/lib/hemme";

export function TripFields({
  trip,
  change,
  section = "all",
}: {
  trip: Trip;
  change: (t: Trip) => void;
  section?: "dates" | "guests" | "all";
}) {
  return (
    <div className="form-grid">
      {section !== "guests" && (
        <>
          <label>
            Заезд
            <input
              type="date"
              required
              min={dateKey(new Date())}
              value={trip.start}
              onChange={(e) => {
                const start = e.target.value;
                change({
                  ...trip,
                  start,
                  end: start < trip.end ? trip.end : "",
                });
              }}
            />
          </label>
          <label>
            Выезд
            <input
              type="date"
              required
              min={trip.start || dateKey(new Date())}
              value={trip.end}
              onChange={(e) => change({ ...trip, end: e.target.value })}
            />
          </label>
        </>
      )}
      {section !== "dates" && (
        <>
          <label>
            Взрослые
            <select
              value={trip.adults}
              onChange={(e) =>
                change({ ...trip, adults: Number(e.target.value) })
              }
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Дети
            <select
              value={trip.children}
              onChange={(e) =>
                change({ ...trip, children: Number(e.target.value) })
              }
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </>
      )}
    </div>
  );
}
