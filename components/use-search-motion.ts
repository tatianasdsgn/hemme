import { useLayoutEffect, useRef, useState } from "react";

const start = 56;
const finish = 208;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

function ease(x: number, from: number, to: number) {
  const k = clamp((x - from) / (to - from));
  return k * k * (3 - 2 * k);
}

// Расстояния считаем по реальным полям. На узких телефонах отступы у них другие.
function measure(form: HTMLFormElement, bar: HTMLDivElement) {
  const base = form.getBoundingClientRect();
  const dock = bar.getBoundingClientRect();
  // На широком экране перед обложкой есть навигация. Берём её высоту
  // из раскладки, не включая текущую анимацию самой формы.
  const heroTop = form.offsetParent!.getBoundingClientRect().top + window.scrollY;
  const buttons = Array.from(bar.querySelectorAll("button"));
  return Array.from(form.querySelectorAll<HTMLElement>("[data-source]"), (field, i) => {
    const icon = field.querySelector("img")!.getBoundingClientRect();
    const rect = field.getBoundingClientRect();
    const button = buttons[i];
    const x = icon.left + icon.width / 2 - dock.left - button.offsetLeft - 25;
    const y = icon.top + icon.height / 2 - base.top + heroTop + form.offsetTop - dock.top - dock.height / 2;
    const inset = i === 0 ? 8 : icon.left - rect.left;
    return { button, x, y, inset, width: i === 0 ? 40 : rect.width, height: i === 0 ? 40 : rect.height };
  });
}

export function useSearchMotion(blocked: boolean) {
  const form = useRef<HTMLFormElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const position = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (!form.current || !bar.current || blocked) return;
    const fields = form.current;
    const dock = bar.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const header = fields.closest("main")?.querySelector("nav");
    function visibleTop() {
      const bounds = header?.getBoundingClientRect();
      return bounds && bounds.top <= 0 ? bounds.bottom : 0;
    }
    let origins = measure(fields, dock);
    let frame = 0;
    let last = 0;
    let target = 0;
    let folded = position.current === finish;

    function draw(s: number) {
      position.current = s;
      const moving = s > start;
      fields.toggleAttribute("data-morph", moving);
      dock.toggleAttribute("data-morph", moving);
      if (!moving) {
        fields.style.transform = "";
        setCompact(false);
        return;
      }
      const labels = 1 - ease(s, start, 84);
      const shrink = ease(s, 72, 126);
      const slide = ease(s, 76, 135);
      const first = origins[0].y;
      // Сначала подписи уходят и поля сужаются вокруг значков. Ряды
      // сближаются только после того, как пути значков перестали пересекаться.
      const base = Math.min(start, Math.max(0, window.scrollY));
      const lift = (first - base) * (1 - ease(s, start, 122));
      const second = 1 - ease(s, 126, 181);
      const third = 1 - ease(s, 140, finish);
      const gapA = mix(origins[1].y - first, 58, shrink) * second;
      const sameRow = Math.abs(origins[2].y - origins[1].y) < 1;
      const gapB = sameRow ? 0 : mix(origins[2].y - origins[1].y, 58, shrink) * third;
      const rows = [lift, lift + gapA, lift + gapA + gapB, lift + gapA + gapB];

      fields.style.setProperty("--labels", String(labels));
      fields.style.transform = labels ? "translateY(" + (window.scrollY - first + lift) + "px)" : "";
      dock.style.setProperty("--tone", String(ease(s, start, 102)));
      dock.style.setProperty("--rail", String(ease(s, 132, finish)));
      dock.style.setProperty("--join", String(ease(s, 128, 171)));
      dock.style.setProperty("--badge", String(ease(s, 115, 145)));

      origins.forEach(({ button, x, inset, width, height }, i) => {
        const padding = mix(inset, 13, shrink);
        const left = x * (1 - slide) + 13 - padding;
        button.style.width = mix(width, 50, shrink) + "px";
        button.style.height = mix(height, 50, shrink) + "px";
        button.style.paddingLeft = padding + "px";
        button.style.transform = "translate3d(" + left + "px," + rows[i] + "px,0)";
      });
      // The moving surfaces are visual only until they reach their final targets.
      dock.toggleAttribute("data-settled", s === finish);
      setCompact(labels === 0);
    }

    function tick(now: number) {
      frame = 0;
      // Если обложка уже ушла за экран, сразу продолжаем с фазы без подписей.
      const current = Math.max(position.current!, Math.min(84, window.scrollY - 78));
      const distance = target - current;
      const ms = Math.min(34, Math.max(1, now - last));
      last = now;
      // На быстром свайпе не перескакиваем сразу из формы в готовое меню.
      const step = Math.min(ms * 0.75, Math.abs(distance) * (1 - Math.exp(-ms / 22)));
      if (Math.abs(distance) < 0.6 || reduced.matches) return draw(target);
      draw(current + Math.sign(distance) * step);
      frame = requestAnimationFrame(tick);
    }

    function aim(next: number) {
      target = next;
      if (next === position.current && !frame) return;
      if (reduced.matches || (next <= start && position.current! <= start)) {
        cancelAnimationFrame(frame);
        frame = 0;
        draw(next);
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    function sync() {
      const y = Math.max(0, window.scrollY);
      const input = fields.querySelector("input");
      const editing = input && input === document.activeElement;
      // Hold a visible editor in place. A pause alone must never fold the form.
      if (editing && input.getBoundingClientRect().bottom > visibleTop()) {
        folded = false;
      } else if (y >= 112) {
        folded = true;
      } else if (y <= start) {
        folded = false;
      }
      if (folded && editing) input.blur();
      aim(folded ? finish : Math.min(y, start));
    }
    function resize() {
      origins = measure(fields, dock);
      draw(position.current!);
      sync();
    }

    const y = Math.max(0, window.scrollY);
    if (position.current === null) folded = y >= 112;
    draw(position.current ?? (folded ? finish : Math.min(y, start)));
    sync();
    const observer = new ResizeObserver(resize);
    observer.observe(fields);
    observer.observe(dock);
    const tools = fields.querySelector(".search-tools");
    if (tools) observer.observe(tools);
    reduced.addEventListener("change", sync);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", sync);
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", resize);
    };
  }, [blocked]);
  return { form, bar, compact };
}
