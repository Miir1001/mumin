import json
from pathlib import Path

from django.contrib.gis.geos import Point
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from apps.businesses.models import Business, BusinessLocation
from apps.businesses.text import to_latin
from apps.categories.models import BusinessCategory
from apps.locations.models import District

DATA = Path(__file__).resolve().parents[2] / "data" / "directory.json"


class Command(BaseCommand):
    help = "Adds the real businesses from open map data. Those added before, or removed since, are left alone."

    @transaction.atomic
    def handle(self, *args, **options):
        known = set(Business.objects.exclude(source_id=None).values_list("source_id", flat=True))
        slugs = set(Business.objects.values_list("slug", flat=True))
        categories = {c.slug: c for c in BusinessCategory.objects.all()}
        districts = {d.slug: d for d in District.objects.all()}
        added = 0
        for row in json.loads(DATA.read_text(encoding="utf-8")):
            google = row.get("google_place_id", "")
            if row["id"] in known:
                if google:
                    Business.objects.filter(source_id=row["id"], google_place_id="").update(google_place_id=google)
                continue
            base = slugify(to_latin(row["name"]))[:120] or "business"
            slug, number = base, 1
            while slug in slugs:
                number += 1
                slug = f"{base}-{number}"
            slugs.add(slug)
            business = Business.objects.create(
                source_id=row["id"], google_place_id=google, is_unclaimed=True, accepts_bookings=False,
                name=row["name"], slug=slug, category=categories[row["category"]],
                phone=row["phone"], website=row["website"],
                instagram=row["instagram"], telegram=row["telegram"],
                publication_status=Business.Status.PUBLISHED, published_at=timezone.now(),
            )
            BusinessLocation.objects.create(
                business=business, district=districts[row["district"]], address=row["address"],
                point=Point(row["lng"], row["lat"], srid=4326),
            )
            business.refresh_search_text()
            added += 1
        self.stdout.write(self.style.SUCCESS(f"Added {added} real businesses."))
