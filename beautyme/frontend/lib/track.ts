import type { Placement, StatKind } from "@/types/billing";

type Event = { business: string; kind: Uppercase<Exclude<StatKind, "booking" | "favorite">>; placement: Placement | "" };
type Tracked = { slug: string; promotedIn?: Placement | "" };

const LIMIT = 100;
const seen = new Set<string>();
const queue: Event[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

/** Fire and forget: counting must never get in a visitor's way. */
function flush() {
  clearTimeout(timer);
  timer = undefined;
  while (queue.length > 0) {
    const events = queue.splice(0, LIMIT);
    fetch("/api/v1/events", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ events }), keepalive: true,
    }).catch(() => undefined);
  }
}

/** Reports that something happened to a business. The API drops repeats and the owner's own visits. */
export function track({ slug, promotedIn = "" }: Tracked, kind: Event["kind"]) {
  const key = `${slug}|${kind}|${promotedIn}`;
  if (seen.has(key)) return;
  seen.add(key);
  if (queue.length === 0) document.addEventListener("visibilitychange", flush, { once: true });
  queue.push({ business: slug, kind, placement: promotedIn });
  timer ??= setTimeout(flush, 1500);
}

let observer: IntersectionObserver | undefined;
const watched = new WeakMap<Element, () => void>();

/** Calls back once, when at least half of the element has been on screen. */
export function whenSeen(element: Element, callback: () => void) {
  observer ??= new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      watched.get(target)?.();
      observer?.unobserve(target);
    }
  }, { threshold: 0.5 });
  watched.set(element, callback);
  observer.observe(element);
  return () => observer?.unobserve(element);
}
