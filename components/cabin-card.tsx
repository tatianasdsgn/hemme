import { Cabin, features, priceText } from "@/lib/hemme";
export function Icon({ name }: { name: string }) {
  return <img alt="" aria-hidden="true" src={"/hemme/" + name + ".svg"} />;
}
export function CabinCard({
  cabin,
  favorite,
  toggle,
  detailHref,
}: {
  cabin: Cabin;
  favorite?: boolean;
  toggle?: () => void;
  detailHref?: string;
}) {
  return (
    <article className="cabin-card">
      <a
        className="card-link"
        href={detailHref ?? "#home/" + cabin.id}
        aria-label={"Открыть домик «" + cabin.name + "»"}
      >
        <img
          className="card-photo"
          src={"/hemme/" + cabin.id + ".png"}
          alt={cabin.name}
        />
        <div className="card-copy">
          <div className="row">
            <h3>{cabin.name}</h3>
            <span className="price">от {priceText(cabin.price)} / ночь</span>
          </div>
          <p className="muted">{cabin.location}</p>
          <p>{cabin.summary}</p>
          <div className="tiles">
            {cabin.tiles.map((t) => (
              <span
                key={t}
                className={"tile " + t}
                title={features[t]}
                aria-label={features[t]}
              >
                <Icon name={t} />
              </span>
            ))}
          </div>
        </div>
      </a>
      {toggle && (
        <button
          className="favorite"
          aria-label={
            (favorite ? "Убрать из избранного: " : "В избранное: ") + cabin.name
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
