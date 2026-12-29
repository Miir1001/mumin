"use client";

import { ChartNoAxesColumn, LayoutGrid, Map as MapIcon, Palette, SquareMousePointer, Store } from "lucide-react";
import { useLocale } from "next-intl";
import { useState, type ReactNode } from "react";
import { BusinessCard, BusinessCardSkeleton } from "@/components/business/business-card";
import { BusinessPreview } from "@/components/business/business-preview";
import { BusinessRow } from "@/components/business/business-row";
import { PreviewProvider } from "@/components/business/preview-provider";
import { DashboardShell, PageTitle } from "@/components/dashboard/dashboard-shell";
import { DataTable } from "@/components/dashboard/data-table";
import { Pagination } from "@/components/dashboard/pagination";
import { StatTile } from "@/components/dashboard/stat-tile";
import { StatusBadge, type PublicationStatus } from "@/components/dashboard/status-badge";
import { Logo } from "@/components/layout/logo";
import { BottomSheet } from "@/components/map/bottom-sheet";
import { MapMarker } from "@/components/map/map-marker";
import { SplitView } from "@/components/map/split-view";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog } from "@/components/ui/dialog";
import { SelectField, TextField } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/format";
import { FIXTURES } from "@/lib/fixtures";
import type { Business } from "@/types/business";

/** Internal, English-only reference for developers. Not linked from the site. */

const NAV = [
  { href: "/design-system#foundations", label: "Foundations", icon: Palette },
  { href: "/design-system#controls", label: "Controls", icon: SquareMousePointer },
  { href: "/design-system#states", label: "States", icon: LayoutGrid },
  { href: "/design-system#listings", label: "Listings", icon: Store },
  { href: "/design-system#map", label: "Map", icon: MapIcon },
  { href: "/design-system#dashboard", label: "Dashboard", icon: ChartNoAxesColumn },
];

const COLORS = [
  ["canvas", "bg-canvas"], ["surface", "bg-surface"], ["ink", "bg-ink"], ["muted", "bg-muted"], ["line", "bg-line"],
  ["accent", "bg-accent"], ["accent-deep", "bg-accent-deep"], ["accent-soft", "bg-accent-soft"], ["premium", "bg-premium"],
  ["success", "bg-success"], ["warning", "bg-warning"], ["error", "bg-error"],
];

const STATUSES: PublicationStatus[] = ["PUBLISHED", "DRAFT", "UNPUBLISHED", "SUSPENDED"];
const PAGE_SIZE = 3;

function Block({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="mb-14 scroll-mt-36 lg:scroll-mt-8">
      <h2 id={`${id}-h`} className="text-xl font-semibold">{title}</h2>
      {note && <p className="mt-1 text-muted">{note}</p>}
      <div className="mt-5 grid gap-6 [&>*]:min-w-0">{children}</div>
    </section>
  );
}

const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-3">{children}</div>;

export function DesignSystem() {
  const locale = useLocale();
  const [chip, setChip] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [selected, setSelected] = useState<Business>(FIXTURES[0]);
  const [page, setPage] = useState(1);
  const pageCount = Math.ceil(FIXTURES.length / PAGE_SIZE);
  const pins = [FIXTURES[0], FIXTURES[1], FIXTURES[2]];

  return (
    <PreviewProvider>
      <DashboardShell
        brand={<Logo />}
        navLabel="Design system sections"
        items={NAV}
      >
        <PageTitle title="Design system" actions={<Link href="/" className={buttonClasses("secondary", "sm")}>Back to homepage</Link>} />
        <Block id="foundations" title="Foundations" note="Onest, the brand palette and its text-safe companions.">
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-6">
            {COLORS.map(([name, cls]) => (
              <li key={name}><span className={`block h-16 rounded-xl border border-line ${cls}`} /><span className="mt-1.5 block text-sm">{name}</span></li>
            ))}
          </ul>
          <div className="grid gap-2">
            <p className="text-5xl font-semibold tracking-[-0.035em]">Goʻzallik, красота, beauty</p>
            <p className="text-2xl font-semibold">Section heading</p>
            <p>Body text at 16 px. <span className="text-muted">Secondary text.</span></p>
          </div>
        </Block>

        <Block id="controls" title="Controls">
          <Row>
            <Button>Primary</Button><Button variant="accent">Accent</Button><Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button><Button disabled>Disabled</Button>
            <Button variant="secondary" onClick={() => setDialog(true)}>Open dialog</Button>
          </Row>
          <Row>
            <Chip selected={chip} onClick={() => setChip(!chip)}>Open now</Chip>
            <Badge>Neutral</Badge><Badge tone="premium">Sponsored</Badge><Badge tone="success">Verified</Badge><Badge tone="warning">Pending</Badge><Badge tone="error">Suspended</Badge>
          </Row>
          <div className="grid max-w-3xl gap-5 sm:grid-cols-3">
            <TextField label="Business name" placeholder="Atlas Hair Studio" />
            <TextField label="Phone" defaultValue="+998 90" error="Enter all nine digits after +998." />
            <SelectField label="City" hint="More cities later."><option>Tashkent</option></SelectField>
          </div>
        </Block>

        <Block id="states" title="States" note="Every data view needs loading, empty, error and success.">
          <div className="grid gap-4 md:grid-cols-3 [&>*]:rounded-card [&>*]:border [&>*]:border-line [&>*]:bg-canvas">
            <div><StateMessage kind="empty" title="No appointments yet" body="Requests appear here as customers send them." /></div>
            <div><StateMessage kind="error" title="Appointments did not load" body="Check your connection and try again." /></div>
            <div><StateMessage kind="success" title="Listing published" body="It is now visible in search." /></div>
          </div>
        </Block>

        <Block id="listings" title="Listings" note="Fixtures, including one without reviews and one without a photo. Used by Explore, Favorites, the map panel and business profiles.">
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            <BusinessCard business={FIXTURES[0]} /><BusinessCard business={FIXTURES[1]} />
            <BusinessCard business={FIXTURES[2]} /><BusinessCard business={FIXTURES[3]} /><BusinessCardSkeleton />
          </div>
          <div className="grid items-start gap-8 lg:grid-cols-2">
            <div className="divide-y divide-line rounded-card border border-line bg-canvas px-5">{pins.map((b) => <BusinessRow key={b.slug} business={b} />)}</div>
            <div className="rounded-card border border-line bg-canvas p-5"><BusinessPreview business={selected} /></div>
          </div>
        </Block>

        <Block id="map" title="Map layout" note="Split view, markers and the draggable sheet. The live version is on the map page; the background here is blank.">
          <div className="h-[36rem] overflow-hidden rounded-card border border-line bg-canvas">
            <SplitView
              labels={{ showMap: "Map", showList: "List" }}
            >{() => ({
              map: (
                <div className="relative h-full overflow-hidden bg-line">
                  {pins.map((b, i) => (
                    <MapMarker
                      key={b.slug}
                      kind={(["sponsored", "premium", "standard"] as const)[i]}
                      name={b.name}
                      price={formatNumber(b.services[0].price, locale)}
                      sponsoredLabel={i === 0 ? "Sponsored" : undefined}
                      selected={selected.slug === b.slug}
                      onClick={() => setSelected(b)}
                      className={["absolute top-16 left-[12%]", "absolute top-32 left-[48%]", "absolute top-52 left-[28%]"][i]}
                    />
                  ))}
                  <div className="lg:hidden"><BottomSheet label="Business preview" handleLabel="Resize preview"><BusinessPreview business={selected} /></BottomSheet></div>
                </div>
              ),
              list: <div className="divide-y divide-line px-5 max-lg:pt-14">{FIXTURES.map((b) => <BusinessRow key={b.slug} business={b} />)}</div>,
            })}</SplitView>
          </div>
        </Block>

        <Block id="dashboard" title="Dashboard" note="Shared by the owner dashboard and Super Admin. This page uses the same shell. No metric is shown until real events exist.">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatTile label="Profile views" value="–" note="No data yet" /><StatTile label="Booking requests" value="–" note="No data yet" /><StatTile label="Loading" value={null} />
          </div>
          <div>
            <DataTable
              caption="Sample businesses"
              rows={FIXTURES.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
              rowKey={(b) => b.slug}
              empty={<StateMessage kind="empty" title="No businesses" />}
              columns={[
                { key: "name", header: "Business (sample)", cell: (b) => <span className="font-medium">{b.name}</span> },
                { key: "status", header: "Status", cell: (b) => { const s = STATUSES[FIXTURES.indexOf(b) % 4]; return <StatusBadge status={s} label={s[0] + s.slice(1).toLowerCase()} />; } },
                { key: "category", header: "Category", cell: (b) => b.categoryName },
                { key: "reviews", header: "Reviews", cell: (b) => b.reviewCount, numeric: true },
              ]}
            />
            <Pagination page={page} pageCount={pageCount} onPage={setPage} labels={{ nav: "Sample businesses pages", previous: "Previous", next: "Next", status: `Page ${page} of ${pageCount}` }} />
          </div>
        </Block>
        {dialog && <Dialog title="Dialog" onClose={() => setDialog(false)}><p className="text-muted">Escape, the close button and the backdrop all dismiss it.</p></Dialog>}
      </DashboardShell>
    </PreviewProvider>
  );
}
