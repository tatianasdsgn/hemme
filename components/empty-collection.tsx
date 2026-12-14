export function EmptyCollection({
  bookings,
  preview,
}: {
  bookings: boolean;
  preview: boolean;
}) {
  const prefix = preview ? "./#" : "#";
  return (
    <section className="kit-collection empty-collection">
      <div className="collection-brand">
        <img src="/hemme/logo-dark.svg" width="65" height="16" alt="Hemme" />
      </div>
      <h1>{bookings ? "Бронирования" : "Избранное"}</h1>
      <img
        className="empty-art"
        src={
          bookings ? "/hemme/bookings-empty.png" : "/hemme/favorites-empty.png"
        }
        width="264"
        height="290"
        alt=""
      />
      <div className="empty-action">
        <h3>
          {bookings ? "Пока нет бронирований" : "Пока тут ничего не сохранено"}
        </h3>
        <a className="primary" href={prefix + "home"}>
          Выбрать
        </a>
      </div>
      {bookings && (
        <a className="kit-history-link" href={prefix + "history"}>
          <span>
            История поездок<small>Завершённые бронирования</small>
          </span>
          <img src="/hemme/chevron.svg" width="24" height="24" alt="" />
        </a>
      )}
    </section>
  );
}
