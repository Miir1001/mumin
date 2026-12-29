"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { LocationMap } from "@/components/map/location-map";
import { StepForm } from "@/components/onboarding/step-form";
import type { StepProps } from "@/components/onboarding/wizard";
import { SelectField, TextField } from "@/components/ui/field";
import type { District } from "@/types/business";

export function LocationStep({ business, submit, save, touch, districts }: StepProps & { districts: District[] }) {
  const t = useTranslations("onboarding.location");
  const saved = business.location;
  const [slug, setSlug] = useState(saved?.district ?? "");
  // Text, so half-typed numbers are possible.
  const [lat, setLat] = useState(saved ? String(saved.lat) : "");
  const [lng, setLng] = useState(saved ? String(saved.lng) : "");
  const move = (newLat: string, newLng: string) => {
    submit.setError(null);
    setLat(newLat);
    setLng(newLng);
  };
  const district = districts.find((d) => d.slug === slug);
  const placed = lat.trim() !== "" && lng.trim() !== "" && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180;
  const problem = (!placed && submit.error ? submit.text("pin_missing") : undefined)
    ?? submit.fieldError("location.lat") ?? submit.fieldError("location.lng");

  return (
    <StepForm
      submit={submit}
      onSubmit={(data) => save({ location: { district: slug, address: data.address, lat: lat.trim() || null, lng: lng.trim() || null } })}
    >
      <p className="font-medium">{t("city")}</p>
      <SelectField required label={t("district")} value={slug} onChange={(e) => setSlug(e.target.value)} error={submit.fieldError("location.district")}>
        <option value="" disabled>{t("chooseDistrict")}</option>
        {districts.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
      </SelectField>
      <TextField name="address" required maxLength={200} autoComplete="street-address" label={t("address")} hint={t("addressHint")} defaultValue={saved?.address} error={submit.fieldError("location.address")} />
      <div className="grid gap-3">
        <p className="text-sm font-medium">{t("pin")}</p>
        <LocationMap
          label={t("pin")}
          at={placed ? { lat: Number(lat), lng: Number(lng) } : null}
          view={district}
          onPick={(at) => { touch(); move(at.lat.toFixed(6), at.lng.toFixed(6)); }}
        />
        <div className="grid grid-cols-2 gap-4">
          <TextField inputMode="decimal" autoComplete="off" label={t("lat")} value={lat} onChange={(e) => move(e.target.value.replace(",", "."), lng)} error={problem} />
          <TextField inputMode="decimal" autoComplete="off" label={t("lng")} value={lng} onChange={(e) => move(lat, e.target.value.replace(",", "."))} />
        </div>
      </div>
    </StepForm>
  );
}
