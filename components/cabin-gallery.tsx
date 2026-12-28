import Image from "next/image";
import { useLayoutEffect, useRef, type PointerEvent, type MouseEvent } from "react";
import type { Cabin } from "@/lib/hemme";
import { Icon } from "./cabin-card";
export function usePhotoSwipe(count: number, index: number, select: (index: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  return {
    onPointerDown(e: PointerEvent) {
      swiped.current = false;
      start.current = e.isPrimary && e.pointerType !== "mouse" && count > 1
        ? { x: e.clientX, y: e.clientY } : null;
    },
    onPointerCancel() { start.current = null; },
    onPointerUp(e: PointerEvent) {
      if (!start.current) return;
      const dx = e.clientX - start.current.x;
      const dy = e.clientY - start.current.y;
      start.current = null;
      if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy) * 1.35) return;
      swiped.current = true;
      select(Math.max(0, Math.min(count - 1, index + (dx < 0 ? 1 : -1))));
    },
    onClickCapture(e: MouseEvent) {
      // A swipe ending on one of the full-screen arrows must not advance twice.
      if (!swiped.current || e.detail === 0) return;
      e.stopPropagation();
      e.preventDefault();
    },
  };
}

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
  const swipe = usePhotoSwipe(cabin.gallery.length, index, select);
  useLayoutEffect(() => {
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
      <div className="gallery-image-area" {...swipe}>
        <Image
          className="full-photo"
          width={800}
          height={1000}
          sizes="(max-width: 699px) 100vw, 760px"
          loading="eager"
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
