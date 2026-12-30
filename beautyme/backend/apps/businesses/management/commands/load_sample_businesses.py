from datetime import datetime, timedelta

from django.conf import settings
from django.contrib.gis.geos import Point
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from apps.billing.models import AdCampaign, Placement
from apps.businesses.models import Business, BusinessLocation, BusinessWorkingHour
from apps.categories.models import BusinessCategory
from apps.locations.models import District
from apps.services.models import BusinessService

# Every business, rating and price below is fictional.

SERVICES = {
    "haircut": ("Soch olish", "Стрижка", "Haircut"),
    "coloring": ("Soch boʻyash", "Окрашивание", "Hair coloring"),
    "styling": ("Soch turmaklash", "Укладка", "Styling"),
    "beardTrim": ("Soqolni tekislash", "Стрижка бороды", "Beard trim"),
    "hotShave": ("Issiq sochiq bilan soqol olish", "Бритьё с горячим полотенцем", "Hot towel shave"),
    "manicure": ("Manikyur", "Маникюр", "Manicure"),
    "pedicure": ("Pedikyur", "Педикюр", "Pedicure"),
    "gelPolish": ("Gel lak", "Гель-лак", "Gel polish"),
    "eveningMakeup": ("Kechki makiyaj", "Вечерний макияж", "Evening makeup"),
    "browShaping": ("Qosh terish", "Коррекция бровей", "Brow shaping"),
    "lashExtensions": ("Kiprik ulash", "Наращивание ресниц", "Lash extensions"),
    "facial": ("Yuz parvarishi", "Уход за лицом", "Facial treatment"),
    "peeling": ("Piling", "Пилинг", "Peeling"),
    "massage": ("Butun tana massaji", "Массаж всего тела", "Full body massage"),
    "backMassage": ("Orqa massaji", "Массаж спины", "Back massage"),
    "hammam": ("Hammom", "Хаммам", "Hammam"),
    "bodyWrap": ("Tanani oʻrash", "Обёртывание", "Body wrap"),
    "consultation": ("Maslahat", "Консультация", "Consultation"),
}

# name, category, district, lat, lng, rating, reviews, published, cover,
# (open hour, close hour, Sunday hours or None), [(service, thousand UZS, minutes)], sponsored
BUSINESSES = [
    ("Atlas Hair Studio", "hair", "mirabad", 41.2945, 69.2801, "4.9", 214, "2026-03-11", "hair-1",
     (9, 21, (9, 21)), [("haircut", 180, 60), ("coloring", 650, 150), ("styling", 220, 45)], True),
    ("Sozanda Salon", "hair", "yunusabad", 41.3562, 69.2874, "4.7", 156, "2026-05-02", "hair-2",
     (9, 20, (10, 18)), [("haircut", 140, 50), ("coloring", 520, 140), ("styling", 170, 40)], False),
    ("Navo Beauty Room", "hair", "shaykhantahur", 41.3228, 69.2433, "4.6", 98, "2026-07-19", "salon-1",
     (10, 20, None), [("haircut", 120, 45), ("styling", 150, 40)], False),
    ("Oydin Hair Lab", "hair", "mirzo-ulugbek", 41.3259, 69.3261, "4.8", 131, "2026-12-08", "salon-2",
     (9, 21, (9, 21)), [("haircut", 160, 60), ("coloring", 590, 150)], False),
    ("Temir Barbershop", "barber", "yakkasaray", 41.2871, 69.2547, "4.9", 302, "2026-02-14", "barber-1",
     (10, 22, (10, 22)), [("haircut", 120, 45), ("beardTrim", 70, 30), ("hotShave", 90, 30)], True),
    ("Usta Barbers", "barber", "mirabad", 41.3021, 69.2741, "4.8", 187, "2026-04-23", "barber-2",
     (9, 23, (9, 23)), [("haircut", 100, 40), ("beardTrim", 60, 25)], False),
    ("Chorsu Cut Club", "barber", "shaykhantahur", 41.3249, 69.2352, "4.6", 143, "2026-08-30", "barber-3",
     (8, 21, (8, 21)), [("haircut", 70, 35), ("beardTrim", 40, 20)], False),
    ("North Line Barbers", "barber", "yunusabad", 41.3671, 69.2905, "4.7", 119, "2026-12-01", "barber-4",
     (10, 22, (11, 20)), [("haircut", 110, 45), ("hotShave", 80, 30)], False),
    ("Nafis Nails", "nails", "mirabad", 41.2978, 69.2872, "4.8", 176, "2026-06-07", "nails-1",
     (9, 21, (9, 21)), [("manicure", 130, 60), ("pedicure", 170, 75), ("gelPolish", 180, 90)], False),
    ("Gilos Nail Bar", "nails", "chilanzar", 41.2822, 69.2121, "4.7", 122, "2026-09-15", "nails-2",
     (10, 20, (10, 20)), [("manicure", 90, 50), ("gelPolish", 140, 80)], False),
    ("Marvarid Studio", "nails", "mirzo-ulugbek", 41.3318, 69.3342, "4.9", 88, "2026-12-15", "nails-3",
     (9, 20, None), [("manicure", 150, 60), ("pedicure", 190, 75)], False),
    ("Lola Nail Room", "nails", "yunusabad", 41.3601, 69.2792, "4.5", 64, "2026-10-21", "nails-4",
     (10, 21, (10, 21)), [("manicure", 85, 50), ("gelPolish", 130, 80)], False),
    ("Zeb Makeup Atelier", "makeup", "yakkasaray", 41.2794, 69.2608, "4.8", 73, "2026-11-04", "makeup-1",
     (8, 19, (8, 19)), [("eveningMakeup", 350, 75), ("styling", 200, 45)], False),
    ("Qalam Brows", "brows", "mirabad", 41.3052, 69.2901, "4.9", 109, "2026-12-19", "brows-1",
     (10, 20, (10, 20)), [("browShaping", 90, 30), ("lashExtensions", 280, 120)], False),
    ("Shabnam Skin Studio", "skincare", "yashnabad", 41.2986, 69.3174, "4.7", 81, "2026-10-02", "skincare-1",
     (9, 19, None), [("facial", 250, 60), ("peeling", 320, 45)], False),
    ("Sokin Massage", "massage", "olmazor", 41.3465, 69.2198, "4.6", 95, "2026-08-11", "massage-1",
     (10, 22, (10, 22)), [("massage", 220, 60), ("backMassage", 140, 30)], False),
    ("Hovuz Spa & Hammam", "spa", "yakkasaray", 41.2903, 69.2462, "4.8", 164, "2026-05-27", "spa-1",
     (9, 23, (9, 23)), [("hammam", 300, 90), ("bodyWrap", 380, 60), ("massage", 260, 60)], True),
    ("Tiniq Beauty Clinic", "clinic", "mirzo-ulugbek", 41.3187, 69.3088, "4.7", 57, "2026-11-22", "clinic-1",
     (9, 18, None), [("consultation", 150, 30), ("peeling", 400, 45)], False),
    # Tashkent districts and services with few listings so far.
    ("Sergeli Style", "hair", "sergeli", 41.2262, 69.2215, "4.5", 47, "2026-09-02", "salon-2",
     (9, 20, (10, 18)), [("haircut", 80, 45), ("coloring", 380, 140)], False),
    ("Bektemir Barbers", "barber", "bektemir", 41.2168, 69.3331, "4.6", 58, "2026-10-12", "barber-3",
     (9, 21, (9, 21)), [("haircut", 60, 35), ("beardTrim", 35, 20)], False),
    ("Uchtepa Nails", "nails", "uchtepa", 41.2914, 69.1772, "4.6", 39, "2026-11-09", "nails-4",
     (10, 20, None), [("manicure", 80, 50), ("pedicure", 110, 70)], False),
    ("Yangihayot Massage", "massage", "yangihayot", 41.2068, 69.2271, "4.7", 33, "2026-11-28", "massage-1",
     (10, 21, (10, 21)), [("massage", 180, 60), ("backMassage", 110, 30)], False),
    ("Nihol Makeup", "makeup", "chilanzar", 41.2768, 69.2069, "4.7", 52, "2026-10-05", "makeup-1",
     (8, 20, (8, 20)), [("eveningMakeup", 280, 75), ("browShaping", 70, 30)], False),
    ("Kamalak Brows", "brows", "yunusabad", 41.3642, 69.2859, "4.8", 61, "2026-09-24", "brows-1",
     (10, 20, (10, 18)), [("browShaping", 80, 30), ("lashExtensions", 240, 120)], False),
    ("Zilol Skin Care", "skincare", "shaykhantahur", 41.3267, 69.2391, "4.6", 44, "2026-08-18", "skincare-1",
     (9, 19, None), [("facial", 210, 60), ("peeling", 290, 45)], False),
    ("Buloq Spa", "spa", "olmazor", 41.3512, 69.2173, "4.7", 77, "2026-07-07", "spa-1",
     (9, 22, (9, 22)), [("hammam", 240, 90), ("bodyWrap", 310, 60)], False),
    ("Shifo Beauty Clinic", "clinic", "yashnabad", 41.2959, 69.3262, "4.6", 36, "2026-12-03", "clinic-1",
     (9, 18, None), [("consultation", 120, 30), ("facial", 260, 60)], False),
    # Bukhara
    ("Gavhar Salon", "hair", "old-bukhara", 39.7752, 64.4212, "4.8", 121, "2026-04-14", "hair-2",
     (9, 20, (9, 20)), [("haircut", 90, 50), ("coloring", 420, 140), ("styling", 120, 40)], True),
    ("Zarafshon Hair", "hair", "bukhara-centre", 39.7611, 64.4263, "4.6", 84, "2026-06-20", "hair-1",
     (9, 20, (10, 18)), [("haircut", 80, 45), ("styling", 110, 40)], False),
    ("Yulduz Beauty Room", "hair", "south-bukhara", 39.7462, 64.4231, "4.5", 41, "2026-10-30", "salon-1",
     (9, 19, None), [("haircut", 60, 45), ("coloring", 330, 130)], False),
    ("Minor Barbershop", "barber", "old-bukhara", 39.7773, 64.4161, "4.9", 168, "2026-03-25", "barber-2",
     (9, 22, (9, 22)), [("haircut", 70, 40), ("beardTrim", 40, 25), ("hotShave", 60, 30)], True),
    ("Karvon Barbers", "barber", "bukhara-centre", 39.7581, 64.4301, "4.7", 92, "2026-07-11", "barber-1",
     (10, 22, (10, 22)), [("haircut", 65, 40), ("beardTrim", 35, 20)], False),
    ("North Gate Barbers", "barber", "north-bukhara", 39.7893, 64.4214, "4.6", 55, "2026-11-16", "barber-4",
     (9, 21, (9, 21)), [("haircut", 50, 35), ("beardTrim", 30, 20)], False),
    ("Anor Nails", "nails", "bukhara-centre", 39.7598, 64.4224, "4.8", 97, "2026-05-19", "nails-1",
     (9, 20, (9, 20)), [("manicure", 75, 60), ("pedicure", 100, 75), ("gelPolish", 110, 90)], False),
    ("Suzani Nail Studio", "nails", "old-bukhara", 39.7741, 64.4183, "4.7", 63, "2026-08-27", "nails-3",
     (10, 20, None), [("manicure", 70, 50), ("gelPolish", 100, 80)], False),
    ("Feruza Makeup", "makeup", "bukhara-centre", 39.7627, 64.4291, "4.8", 58, "2026-09-08", "makeup-1",
     (8, 19, (8, 19)), [("eveningMakeup", 220, 75), ("styling", 130, 45)], False),
    ("Kelin Makeup House", "makeup", "east-bukhara", 39.7688, 64.4478, "4.6", 37, "2026-11-25", "makeup-1",
     (7, 18, (7, 18)), [("eveningMakeup", 190, 75)], False),
    ("Sadaf Brows", "brows", "south-bukhara", 39.7481, 64.4279, "4.8", 49, "2026-10-17", "brows-1",
     (10, 19, (10, 19)), [("browShaping", 50, 30), ("lashExtensions", 180, 120)], False),
    ("Kiprik Studio", "brows", "bukhara-centre", 39.7574, 64.4247, "4.6", 34, "2026-12-11", "brows-1",
     (10, 20, None), [("lashExtensions", 170, 120), ("browShaping", 45, 30)], False),
    ("Rayhon Skin Studio", "skincare", "bukhara-centre", 39.7603, 64.4312, "4.7", 46, "2026-08-05", "skincare-1",
     (9, 19, None), [("facial", 160, 60), ("peeling", 220, 45)], False),
    ("Orom Massage", "massage", "east-bukhara", 39.7702, 64.4441, "4.7", 71, "2026-06-13", "massage-1",
     (10, 22, (10, 22)), [("massage", 150, 60), ("backMassage", 90, 30)], False),
    ("Ipak Massage Room", "massage", "north-bukhara", 39.7871, 64.4249, "4.5", 29, "2026-12-17", "massage-1",
     (10, 21, (10, 21)), [("massage", 130, 60)], False),
    ("Old Dome Hammam", "spa", "old-bukhara", 39.7758, 64.4152, "4.9", 143, "2026-04-02", "spa-1",
     (8, 22, (8, 22)), [("hammam", 200, 90), ("massage", 170, 60), ("bodyWrap", 230, 60)], True),
    ("Chashma Spa", "spa", "south-bukhara", 39.7433, 64.4302, "4.6", 38, "2026-09-29", "spa-1",
     (9, 21, (9, 21)), [("hammam", 160, 90), ("massage", 140, 60)], False),
    ("Sharq Beauty Clinic", "clinic", "east-bukhara", 39.7661, 64.4462, "4.7", 42, "2026-10-24", "clinic-1",
     (9, 18, None), [("consultation", 90, 30), ("peeling", 280, 45)], False),
]


class Command(BaseCommand):
    help = "Recreates the fictional sample businesses. Refuses to run outside development."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Sample businesses are for development only (DJANGO_DEBUG=1).")
        Business.objects.filter(is_sample=True).delete()
        for (name, category, district, lat, lng, rating, reviews, published, cover,
             (opens, closes, sunday), services, sponsored) in BUSINESSES:
            business = Business.objects.create(
                name=name, slug=slugify(name), is_sample=True,
                category=BusinessCategory.objects.get(slug=category),
                publication_status=Business.Status.PUBLISHED,
                published_at=timezone.make_aware(datetime.fromisoformat(published)),
                rating_average=rating, review_count=reviews, cover_url=f"/images/{cover}.jpg",
            )
            BusinessLocation.objects.create(
                business=business, district=District.objects.get(slug=district),
                point=Point(lng, lat, srid=4326),
            )
            for weekday in range(7):
                hours = (opens, closes) if weekday < 6 else sunday
                if hours:
                    BusinessWorkingHour.objects.create(
                        business=business, weekday=weekday,
                        opens_at=hours[0] * 60, closes_at=hours[1] * 60,
                    )
            for key, thousands, minutes in services:
                uz, ru, en = SERVICES[key]
                BusinessService.objects.create(
                    business=business, name_uz=uz, name_ru=ru, name_en=en,
                    price=thousands * 1000, duration_minutes=minutes,
                )
            business.refresh_search_text()
            for kind in (Placement.FEATURED, Placement.MAP, Placement.HOMEPAGE) if sponsored else ():
                # Fictional like the business itself: no payment, so no revenue.
                AdCampaign.objects.create(
                    business=business, name="Sample", placement=kind, days=365, price=0,
                    requested_start=timezone.localdate(), status=AdCampaign.Status.APPROVED,
                    starts_at=timezone.now(), ends_at=timezone.now() + timedelta(days=365),
                )
        self.stdout.write(self.style.SUCCESS(f"Loaded {len(BUSINESSES)} sample businesses."))
