import { useEffect, useRef } from "react";
import type { Cabin } from "@/lib/hemme";
import { Icon } from "./cabin-card";
export function CabinGallery({
  cabin,
  index,
  select,
  close,
}: {
  cabin: Cabin;
  index: number;
  select: (index: number) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const touch = useRef<number | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function move(delta: number) {
    select(Math.max(0, Math.min(cabin.gallery.length - 1, index + delta)));
  }
  return (
    <dialog
      ref={ref}
      className="full-gallery"
      aria-label="Все фото"
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          move(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div
        className="gallery-image-area"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const delta = e.changedTouches[0].clientX - touch.current;
          touch.current = null;
          if (Math.abs(delta) > 40) {
            e.preventDefault();
            move(delta < 0 ? 1 : -1);
          }
        }}
      >
        <img
          className="full-photo"
          src={"/hemme/" + cabin.gallery[index] + ".png"}
          alt={cabin.name + ", фото " + (index + 1)}
        />
        {cabin.gallery.length > 1 && (
          <>
            <button
              type="button"
              className="previous-photo"
              aria-label="Предыдущее фото"
              disabled={index === 0}
              onClick={() => move(-1)}
            />
            <button
              type="button"
              className="next-photo"
              aria-label="Следующее фото"
              disabled={index === cabin.gallery.length - 1}
              onClick={() => move(1)}
            />
          </>
        )}
      </div>
      <button
        type="button"
        className="close-gallery"
        aria-label="Закрыть"
        onClick={close}
      >
        <Icon name="back" />
      </button>
      <div className="dots">
        {cabin.gallery.map((asset, i) => (
          <button
            type="button"
            key={asset}
            onClick={() => select(i)}
            aria-label={"Фото " + (i + 1)}
            aria-pressed={index === i}
          />
        ))}
      </div>
      <span className="sr-only" aria-live="polite">
        {index + 1} / {cabin.gallery.length}
      </span>
    </dialog>
  );
}
