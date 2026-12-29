from django.contrib.gis.geos import Point
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.categories.models import BusinessCategory
from apps.locations.models import City, District

# slug, uz, ru, en, lat, lng (approximate district centres)
DISTRICTS = [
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
]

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
    help = "Creates Tashkent, its districts and the launch categories. Existing rows are kept."

    @transaction.atomic
    def handle(self, *args, **options):
        tashkent, _ = City.objects.get_or_create(slug="tashkent", defaults={
            "name_uz": "Toshkent", "name_ru": "Ташкент", "name_en": "Tashkent",
            "centre": Point(69.2797, 41.3111, srid=4326), "is_active": True,
        })
        for slug, uz, ru, en, lat, lng in DISTRICTS:
            District.objects.get_or_create(city=tashkent, slug=slug, defaults={
                "name_uz": uz, "name_ru": ru, "name_en": en, "centre": Point(lng, lat, srid=4326),
            })
        for position, (slug, uz, ru, en, keywords) in enumerate(CATEGORIES):
            BusinessCategory.objects.get_or_create(slug=slug, defaults={
                "name_uz": uz, "name_ru": ru, "name_en": en,
                "keywords": keywords, "position": position,
            })
        self.stdout.write(self.style.SUCCESS("Reference data is in place."))
