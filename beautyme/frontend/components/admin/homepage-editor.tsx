"use client";

import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { LANGUAGES } from "@/components/layout/language-switcher";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "@/components/ui/field";
import { routing } from "@/i18n/routing";
import { send } from "@/lib/browser-api";
import { useSubmit } from "@/lib/use-submit";
import type { AdminHomepage, Banner, BusinessRow, Page, Texts } from "@/types/admin";

const MAX_BANNERS = 5;
const MAX_PICKS = 8;
const emptyBanner: Banner = { title: {}, body: {}, action: {}, link: "", is_visible: true };
type Submit = ReturnType<typeof useSubmit>;

/** One text in the three languages of the site. */
function Languages({ label, value, path, submit, maxLength, onChange }: {
  label: string; value: Texts; path: string; submit: Submit; maxLength: number; onChange: (value: Texts) => void;
}) {
  return (
    <fieldset className="grid gap-3 lg:grid-cols-3">
      <legend className="mb-2 font-medium">{label}</legend>
      {routing.locales.map((l) => (
        <TextField key={l} lang={l} label={LANGUAGES[l]} value={value[l] ?? ""} maxLength={maxLength} autoComplete="off" onChange={(e) => onChange({ ...value, [l]: e.target.value })} error={submit.fieldError(`${path}.${l}`)} />
      ))}
    </fieldset>
  );
}

export function HomepageEditor({ initial }: { initial: AdminHomepage }) {
  const t = useTranslations("admin.content");
  const panel = useTranslations("panel");
  const submit = useSubmit();
  const [page, setPage] = useState(initial);
  const [names, setNames] = useState(initial.featured_names);
  const [saved, setSaved] = useState(false);
  const change = (changes: Partial<AdminHomepage>) => {
    setSaved(false);
    submit.setError(null);
    setPage({ ...page, ...changes });
  };
  const move = (index: number, by: number) => {
    const sections = [...page.sections];
    [sections[index], sections[index + by]] = [sections[index + by], sections[index]];
    change({ sections });
  };
  const setBanner = (index: number, changes: Partial<Banner>) => change({ banners: page.banners.map((b, i) => (i === index ? { ...b, ...changes } : b)) });
  const save = async () => {
    const { hero_title, hero_subtitle, banners, featured, sections } = page;
    if (await submit.run(() => send<AdminHomepage>("PATCH", "admin/settings/homepage", { hero_title, hero_subtitle, banners, featured, sections }))) setSaved(true);
  };

  return (
    <form id={submit.formId} noValidate className="grid max-w-5xl gap-6" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Card title={t("hero")} body={t("heroHint")}>
        <Languages label={t("hero_title")} value={page.hero_title} path="hero_title" submit={submit} maxLength={90} onChange={(hero_title) => change({ hero_title })} />
        <Languages label={t("hero_subtitle")} value={page.hero_subtitle} path="hero_subtitle" submit={submit} maxLength={200} onChange={(hero_subtitle) => change({ hero_subtitle })} />
      </Card>
      <Card title={t("sections")}>
        <ol className="max-w-xl divide-y divide-line">
          {page.sections.map(({ key, is_visible }, i) => {
            const name = t(`section.${key}`);
            return (
              <li key={key} className="flex items-center gap-2 py-1.5">
                <label className="flex min-h-11 flex-1 items-center gap-3">
                  <input type="checkbox" checked={is_visible} aria-label={t("show", { name })} onChange={(e) => change({ sections: page.sections.map((s) => (s.key === key ? { ...s, is_visible: e.target.checked } : s)) })} className="size-5 shrink-0 accent-ink" />{name}
                </label>
                <Button variant="ghost" className="px-3" disabled={i === 0} aria-label={t("up", { name })} onClick={() => move(i, -1)}><ArrowUp aria-hidden className="size-4.5" /></Button>
                <Button variant="ghost" className="px-3" disabled={i === page.sections.length - 1} aria-label={t("down", { name })} onClick={() => move(i, 1)}><ArrowDown aria-hidden className="size-4.5" /></Button>
              </li>
            );
          })}
        </ol>
      </Card>
      <Card title={t("banners")}>
        {page.banners.map((banner, i) => (
          <div key={i} role="group" aria-label={t("banner", { number: i + 1 })} className="grid gap-5 rounded-xl border border-line p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <label className="flex min-h-11 items-center gap-3 font-medium">
                <input type="checkbox" checked={banner.is_visible} onChange={(e) => setBanner(i, { is_visible: e.target.checked })} className="size-5 accent-ink" />{t("visible")}
              </label>
              <Button variant="ghost" className="px-3" aria-label={t("removeBanner", { number: i + 1 })} onClick={() => change({ banners: page.banners.filter((_, at) => at !== i) })}><Trash2 aria-hidden className="size-4.5" /></Button>
            </div>
            <Languages label={t("title")} value={banner.title} path={`banners.${i}.title`} submit={submit} maxLength={80} onChange={(title) => setBanner(i, { title })} />
            <Languages label={t("body")} value={banner.body} path={`banners.${i}.body`} submit={submit} maxLength={240} onChange={(body) => setBanner(i, { body })} />
            <TextField label={t("link")} hint={t("linkHint")} value={banner.link} maxLength={300} autoComplete="off" onChange={(e) => setBanner(i, { link: e.target.value })} error={submit.fieldError(`banners.${i}.link`)} />
            {banner.link && <Languages label={t("action")} value={banner.action} path={`banners.${i}.action`} submit={submit} maxLength={40} onChange={(action) => setBanner(i, { action })} />}
          </div>
        ))}
        {page.banners.length < MAX_BANNERS && <Button variant="secondary" className="justify-self-start" onClick={() => change({ banners: [...page.banners, emptyBanner] })}><Plus aria-hidden className="size-4" />{t("addBanner")}</Button>}
      </Card>
      <Card title={t("featured")} body={t("featuredBody")}>
        {submit.fieldError("featured") && <FormAlert>{submit.fieldError("featured")}</FormAlert>}
        {page.featured.length === 0 ? <p className="text-muted">{t("noPicks")}</p> : (
          <ul className="flex flex-wrap gap-2">
            {page.featured.map((id) => (
              <li key={id} className="flex items-center rounded-control border border-line pl-3 font-medium">
                {names[id] ?? id}
                <button type="button" aria-label={t("removePick", { name: names[id] ?? String(id) })} onClick={() => change({ featured: page.featured.filter((f) => f !== id) })} className="grid size-11 place-items-center"><X aria-hidden className="size-4" /></button>
              </li>
            ))}
          </ul>
        )}
        {page.featured.length < MAX_PICKS && (
          <Picker chosen={page.featured} onPick={(b) => { setNames({ ...names, [b.id]: b.name }); change({ featured: [...page.featured, b.id] }); }} />
        )}
      </Card>
      <div className="sticky bottom-0 flex flex-wrap items-center gap-4 border-t border-line bg-surface py-4">
        <Button type="submit" size="lg" disabled={submit.pending}>{panel("save")}</Button>
        <p role="status" className="text-success-deep">{saved && panel("saved")}</p>
        {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
      </div>
    </form>
  );
}

function Picker({ chosen, onPick }: { chosen: number[]; onPick: (business: BusinessRow) => void }) {
  const t = useTranslations("admin");
  const search = useSubmit();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<BusinessRow[] | null>(null);
  const run = async () => {
    const data = await search.run(() => send<Page<BusinessRow>>("GET", `admin/businesses?${new URLSearchParams({ status: "PUBLISHED", q, page_size: "8" })}`));
    if (data) setFound(data.results);
  };
  const left = found?.filter((b) => !chosen.includes(b.id));
  return (
    <div className="grid max-w-xl gap-3">
      <div className="flex items-end gap-2">
        <div className="flex-1"><TextField type="search" label={t("content.find")} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); run(); } }} /></div>
        <Button variant="secondary" disabled={search.pending} onClick={run}>{t("search")}</Button>
      </div>
      {search.formError && <FormAlert>{search.formError}</FormAlert>}
      <div role="status">{left?.length === 0 && <p className="text-muted">{t("none")}</p>}</div>
      <ul className="divide-y divide-line">
        {left?.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate">{b.name}</span>
            <Button variant="secondary" size="sm" aria-label={t("content.addPick", { name: b.name })} onClick={() => onPick(b)}><Plus aria-hidden className="size-4" />{t("items.add")}</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Card = ({ title, body, children }: { title: string; body?: string; children: ReactNode }) => (
  <section className="grid gap-5 rounded-card border border-line bg-canvas p-5 sm:p-7">
    <div><h2 className="text-xl font-semibold">{title}</h2>{body && <p className="mt-1 max-w-2xl text-muted">{body}</p>}</div>
    {children}
  </section>
);
