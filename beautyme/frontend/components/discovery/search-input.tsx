"use client";

import { Search, Store } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { businessNames, type NameMatch } from "@/lib/api";
import { cx } from "@/lib/cx";
import { filterHref } from "@/lib/filters";

const SERVICES = ["haircut", "manicure", "makeup", "massage", "facial", "beard"] as const;

/** The search phrase. Offers business names and common services while someone types. */
export function SearchInput({ city, initial = "", autoFocus }: { city: string; initial?: string; autoFocus?: boolean }) {
  const t = useTranslations("search");
  const common = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [names, setNames] = useState<NameMatch[]>([]);
  const typed = text.trim();
  const wanted = open && typed.length > 1 ? typed : "";

  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      // Without suggestions the search itself still works.
      businessNames(wanted, city, locale, controller.signal).catch(() => []).then((found) => {
        if (controller.signal.aborted) return;
        setNames(found);
        setActive(-1);
      });
    }, 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [wanted, city, locale]);

  const services = SERVICES.map((key) => t(`suggestions.${key}`)).filter((name) => name.toLocaleLowerCase(locale).includes(typed.toLocaleLowerCase(locale)));
  const options = wanted ? [
    ...names.map((b) => ({ key: b.slug, icon: Store, name: b.name, about: b.isSample ? `${common("sample")}, ${b.about}` : b.about, href: `/business/${b.slug}`, text: b.name })),
    ...services.map((name) => ({ key: `service:${name}`, icon: Search, name, about: "", href: filterHref("/search", { q: name }), text: name })),
  ] : [];
  const shown = options.length > 0;

  const choose = (option: (typeof options)[number]) => {
    setText(option.text);
    setOpen(false);
    router.push(option.href);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && shown) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "Enter") {
      if (shown && options[active]) {
        event.preventDefault();
        choose(options[active]);
      } else setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (!shown) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      // One extra position, -1, is the text itself.
      setActive((now) => ((now + 1 + step + options.length + 1) % (options.length + 1)) - 1);
    }
  };

  return (
    <div className="bg-canvas focus-within:shadow-[inset_0_-2px_0_var(--color-ink)]">
      <label className="grid cursor-text gap-0.5 px-5 py-3.5">
        <span className="text-sm font-medium">{t("what")}</span>
        <input
          name="q"
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={shown}
          aria-controls={shown ? id : undefined}
          aria-activedescendant={shown && active >= 0 ? `${id}-${active}` : undefined}
          autoFocus={autoFocus}
          maxLength={120}
          value={text}
          onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1); }}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
          placeholder={t("whatPlaceholder")}
          autoComplete="off"
          enterKeyHint="search"
          className="min-h-7 w-full bg-transparent text-base outline-none placeholder:text-muted"
        />
      </label>
      {shown && (
        <ul id={id} role="listbox" aria-label={t("options")} className="absolute top-21 left-0 z-20 max-h-96 w-full overflow-y-auto rounded-card border border-line bg-canvas p-2 shadow-float lg:w-1/2">
          {options.map(({ key, icon: Icon, name, about }, index) => (
            <li
              key={key}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              // Keeps the focus in the field, so that the list is still there for the click.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(options[index])}
              className={cx("flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-3 py-2 hover:bg-surface", index === active && "bg-surface")}
            >
              <Icon aria-hidden className="size-4.5 shrink-0 text-muted" />
              <span className="min-w-0">
                <span className="block truncate font-medium">{name}</span>
                {about && <span className="block truncate text-sm text-muted">{about}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
