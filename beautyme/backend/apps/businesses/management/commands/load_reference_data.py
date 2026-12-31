from django.contrib.gis.geos import Point
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.categories.models import BusinessCategory
from apps.locations.models import City, District
from apps.locations.regions import DISTRICTS as REGION_DISTRICTS
from apps.locations.regions import REGIONS

# What a visitor chooses: Tashkent, then every region. The first one is the default.
# slug, uz, ru, en, lat, lng
CITIES = [
    ("tashkent", "Toshkent", "Ташкент", "Tashkent", 41.3111, 69.2797),
    ("bukhara", "Buxoro", "Бухара", "Bukhara", 39.7680, 64.4220),
    *REGIONS,
]

# slug, uz, ru, en, lat, lng (approximate centres). Those of the other regions are in apps/locations/regions.py.
DISTRICTS = {"tashkent": [
    ("mirabad", "Mirobod", "Мирабад", "Mirabad", 41.286, 69.283),
    ("yunusabad", "Yunusobod", "Юнусабад", "Yunusabad", 41.365, 69.288),
    ("mirzo-ulugbek", "Mirzo Ulugʻbek", "Мирзо-Улугбек", "Mirzo Ulugbek", 41.325, 69.335),
    ("shaykhantahur", "Shayxontohur", "Шайхантахур", "Shaykhantahur", 41.325, 69.235),
    ("yakkasaray", "Yakkasaroy", "Яккасарай", "Yakkasaray", 41.283, 69.250),
    ("chilanzar", "Chilonzor", "Чиланзар", "Chilanzar", 41.275, 69.205),
    ("yashnabad", "Yashnobod", "Яшнабад", "Yashnabad", 41.295, 69.325),
    ("olmazor", "Olmazor", "Алмазар", "Olmazor", 41.350, 69.215),
    ("sergeli", "Sergeli", "Сергели", "Sergeli", 41.225, 69.220),
    ("bektemir", "Bektemir", "Бектемир", "Bektemir", 41.215, 69.335),
    ("uchtepa", "Uchtepa", "Учтепа", "Uchtepa", 41.290, 69.175),
    ("yangihayot", "Yangihayot", "Янгихаёт", "Yangihayot", 41.205, 69.225),
], "bukhara": [
    # Bukhara has no official city districts, so these are parts of the city.
    ("old-bukhara", "Eski Buxoro", "Старая Бухара", "Old Bukhara", 39.777, 64.417),
    ("bukhara-centre", "Buxoro markazi", "Центр Бухары", "Bukhara centre", 39.759, 64.426),
    ("north-bukhara", "Shimoliy Buxoro", "Северная Бухара", "North Bukhara", 39.790, 64.422),
    ("east-bukhara", "Sharqiy Buxoro", "Восточная Бухара", "East Bukhara", 39.769, 64.450),
    ("south-bukhara", "Janubiy Buxoro", "Южная Бухара", "South Bukhara", 39.744, 64.426),
]}

NAMES = ("name_uz", "name_ru", "name_en")

# slug, uz, ru, en, extra search words
CATEGORIES = [
    ("nails", "Tirnoq studiyalari", "Ногтевые студии", "Nail studios", "nail salon маникюр ногти tirnoq salon"),
    ("makeup", "Makiyaj", "Макияж", "Makeup", "make up artist визажист vizajist"),
    ("brows", "Qosh va kiprik", "Брови и ресницы", "Brows and lashes", "eyebrows eyelashes lash brow бровист"),
    ("barber", "Sartaroshxonalar", "Барбершопы", "Barbershops", "barber barbershop барбершоп sartarosh barbershop"),
    ("hair", "Goʻzallik salonlari", "Салоны красоты", "Hair salons", "beauty salon salons hairdresser парикмахерская салон salon"),
    ("skincare", "Teri parvarishi", "Уход за кожей", "Skincare", "cosmetology facial skin косметология косметолог kosmetolog"),
    ("massage", "Massaj", "Массаж", "Massage", "massage therapist массажист massajchi"),
    ("spa", "Spa", "Спа", "Spa", "wellness hammam sauna"),
    ("clinic", "Goʻzallik klinikalari", "Клиники красоты", "Beauty clinics", "clinic cosmetology клиника klinika"),
]


class Command(BaseCommand):
    help = "Creates the cities, their districts and the launch categories. Existing rows are kept."

    @transaction.atomic
    def handle(self, *args, **options):
        for city_slug, *city_names, city_lat, city_lng in CITIES:
            city, _ = City.objects.get_or_create(slug=city_slug, defaults={
                **dict(zip(NAMES, city_names, strict=True)),
                "centre": Point(city_lng, city_lat, srid=4326), "is_active": True,
            })
            for slug, *names, lat, lng in [*DISTRICTS.get(city_slug, []), *REGION_DISTRICTS.get(city_slug, [])]:
                District.objects.get_or_create(slug=slug, defaults={
                    "city": city, **dict(zip(NAMES, names, strict=True)),
                    "centre": Point(lng, lat, srid=4326),
                })
        for position, (slug, uz, ru, en, keywords) in enumerate(CATEGORIES):
            BusinessCategory.objects.get_or_create(slug=slug, defaults={
                "name_uz": uz, "name_ru": ru, "name_en": en,
                "keywords": keywords, "position": position,
            })
        self.stdout.write(self.style.SUCCESS("Reference data is in place."))
