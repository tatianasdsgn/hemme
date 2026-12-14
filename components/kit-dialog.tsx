import { useLayoutEffect, useRef, type ReactNode } from "react";
export function KitDialog({
  title,
  close,
  anchor,
  children,
  actionLabel = "Закрыть",
  action = close,
  variant = "",
}: {
  title: string;
  close: () => void;
  anchor?: HTMLElement | null;
  children: ReactNode;
  actionLabel?: string;
  action?: () => void;
  variant?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    function place() {
      if (!dialog || !anchor) return;
      const shell = anchor.closest("main")!.getBoundingClientRect(),
        field = anchor.getBoundingClientRect();
      const height = window.visualViewport?.height ?? window.innerHeight;
      const top = Math.max(8, Math.min(field.bottom + 8, height - 235));
      Object.assign(dialog.style, {
        left: shell.left + 16 + "px",
        width: shell.width - 32 + "px",
        top: top + "px",
        maxHeight: height - top - 8 + "px",
      });
    }
    place();
    dialog.showModal();
    window.addEventListener("resize", place);
    window.visualViewport?.addEventListener("resize", place);
    return () => {
      window.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("resize", place);
      dialog.close();
    };
  }, [anchor]);
  return (
    <dialog
      ref={ref}
      className={"kit-dialog " + (anchor ? "kit-anchored " : "") + variant}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        const b = ref.current?.getBoundingClientRect();
        if (
          e.target === ref.current &&
          b &&
          (e.clientX < b.left ||
            e.clientX > b.right ||
            e.clientY < b.top ||
            e.clientY > b.bottom)
        )
          close();
      }}
    >
      <div className="filter-heading">
        <h2>{title}</h2>
        <button type="button" onClick={action}>
          {actionLabel}
        </button>
      </div>
      {children}
    </dialog>
  );
}
