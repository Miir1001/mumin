"""Starting prices. The Super Admin edits them later, so this never runs over an existing row."""

from django.db import migrations

PLANS = [
    {"code": "FREE", "rank": 0, "name_uz": "Bepul", "name_ru": "Бесплатный", "name_en": "Free",
     "description_uz": "Biznesingiz qidiruvda va xaritada.",
     "description_ru": "Ваш бизнес в поиске и на карте.",
     "description_en": "Your business in search and on the map.",
     "monthly_price": 0, "yearly_price": 0, "max_photos": 10},
    {"code": "PRO", "rank": 1, "name_uz": "Pro", "name_ru": "Pro", "name_en": "Pro",
     "description_uz": "Roʻyxatlarda yuqoriroq oʻrin, koʻproq surat va batafsil statistika.",
     "description_ru": "Место выше в списках, больше фото и подробная статистика.",
     "description_en": "A higher place in lists, more photos and detailed statistics.",
     "monthly_price": 149_000, "yearly_price": 1_490_000, "max_photos": 30,
     "placements": ["FEATURED", "CATEGORY"], "advanced_analytics": True, "offers": True},
    {"code": "PLUS", "rank": 2, "name_uz": "Business Plus", "name_ru": "Business Plus", "name_en": "Business Plus",
     "description_uz": "Bosh sahifa, qidiruv va xaritada ham yuqori oʻrin.",
     "description_ru": "Место выше также на главной, в поиске и на карте.",
     "description_en": "A higher place on the homepage, in search and on the map too.",
     "monthly_price": 299_000, "yearly_price": 2_990_000, "max_photos": 60,
     "placements": ["FEATURED", "CATEGORY", "SEARCH", "MAP", "HOMEPAGE"], "advanced_analytics": True,
     "offers": True, "insights": True, "manager_accounts": 5, "priority_support": True},
]

# placement, uz, ru, en, UZS for seven days
PRODUCTS = [
    ("FEATURED", "Tavsiya etilganlar boshida", "Первые в рекомендациях", "Top of recommended", 99_000),
    ("CATEGORY", "Oʻz toifasida birinchi", "Первые в своей категории", "Top of its category", 79_000),
    ("SEARCH", "Qidiruv natijalari boshida", "Первые в результатах поиска", "Top of search results", 89_000),
    ("MAP", "Xaritada ajratilgan belgi", "Выделенная метка на карте", "Highlighted on the map", 69_000),
    ("HOMEPAGE", "Bosh sahifada", "На главной странице", "On the homepage", 199_000),
]


def add(apps, schema_editor):
    for plan in PLANS:
        apps.get_model("billing", "SubscriptionPlan").objects.get_or_create(code=plan["code"], defaults=plan)
    for placement, uz, ru, en, price in PRODUCTS:
        apps.get_model("billing", "AdProduct").objects.get_or_create(placement=placement, defaults={
            "name_uz": uz, "name_ru": ru, "name_en": en, "days": 7, "price": price,
        })


class Migration(migrations.Migration):
    dependencies = [("billing", "0001_initial")]
    operations = [migrations.RunPython(add, migrations.RunPython.noop)]
