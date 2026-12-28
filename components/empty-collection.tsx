export function EmptyCollection({
  create,
  bookings,
  preview,
  login,
}: {
  create?: () => void;
  bookings: boolean;
  preview: boolean;
  login?: React.MouseEventHandler<HTMLButtonElement>;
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
          {login ? "Войдите, чтобы увидеть свои бронирования" :
            bookings ? "Пока нет бронирований" : "Пока тут ничего не сохранено"}
        </h3>
        {login ? (
          <button type="button" className="primary" onClick={login}>Войти</button>
        ) : (
          <a className="primary" href={prefix + "home"}>Выбрать</a>
        )}
      </div>
      {create && <button className="text-button" onClick={create}>Создать подборку</button>}
      {bookings && !login && (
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
