import { ZoneIcon } from "./cabin-privacy";
import { privacySummary, type Privacy } from "@/lib/privacy";
import { CabinPhoto } from "./cabin-photo";
import { Cabin, features, priceText } from "@/lib/hemme";
export function Icon({ name }: { name: string }) {
  return <img alt="" aria-hidden="true" src={"/hemme/" + name + ".svg"} />;
}
export function CabinCard({
  cabin,
  privacy,
  favorite,
  hasLists,
  toggle,
  detailHref,
  showAmenities,
}: {
  cabin: Cabin;
  privacy?: Privacy;
  favorite?: boolean;
  hasLists?: boolean;
  toggle?: () => void;
  detailHref?: string;
  showAmenities?: boolean;
}) {
  const summary = privacySummary(privacy);
  const noTerrace = privacy?.terrace === "absent";
  const amenities = cabin.tiles.filter(t => t !== "terrace" || !noTerrace);
  return (
    <article className="cabin-card">
      <a
        className="card-link"
        href={detailHref ?? "#home/" + cabin.id}
        aria-label={"Открыть домик «" + cabin.name + "»"}
      >
        <div className="card-photo">
          <CabinPhoto
            fill
            sizes="(max-width: 699px) calc(100vw - 32px), (max-width: 1079px) 48vw, 440px"
            loading={showAmenities ? "eager" : "lazy"}
            name={cabin.id}
            alt={cabin.name}
          />
        </div>
        <div className="card-copy">
          <div className="row">
            <h3>{cabin.name}</h3>
            <span className="price">от {priceText(cabin.price)} / ночь</span>
          </div>
          <p className="muted">{cabin.location}</p>
          {summary ? (
            <p className="privacy-line"><ZoneIcon name="hidden"/>{summary}</p>
          ) : <p>{noTerrace && cabin.id === "pine" ? "Выход к воде" : cabin.summary}</p>}
          {!showAmenities && <div className="tiles">
            {amenities.map((t) => (
              <span
                key={t}
                className={"tile " + t}
                title={features[t]}
                aria-label={features[t]}
              >
                <Icon name={t} />
              </span>
            ))}
          </div>}
        </div>
      </a>
      {showAmenities && (
        <div className="tiles amenity-labels" role="group" aria-label="Удобства домика">
          {amenities.map(t => (
            <span key={t}>
              <span className={"tile " + t}><Icon name={t} /></span>
              <span className="amenity-name">{features[t]}</span>
            </span>
          ))}
        </div>
      )}
      {toggle && (
        <button
          className="favorite"
          aria-label={
            (hasLists ? "Выбрать подборки: " : favorite ? "Убрать из избранного: " : "В избранное: ") + cabin.name
          }
          aria-pressed={!!favorite}
          onClick={toggle}
        >
          <Icon name={favorite ? "heart-olive" : "heart-dark"} />
        </button>
      )}
    </article>
  );
}
