"""What each message says and where it leads. The site and every channel use these texts."""

from collections import defaultdict
from datetime import datetime

from django.utils import timezone

from apps.translation import LANGUAGES

# kind: (page, Uzbek, Russian, English)
TEXTS = {
    # To customers
    "BOOKING_CONFIRMED": (
        "/account/bookings",
        "{business} yozuvingizni tasdiqladi: {service}, {when}.",
        "{business} подтверждает запись: {service}, {when}.",
        "{business} confirmed your appointment: {service}, {when}.",
    ),
    "BOOKING_DECLINED": (
        "/account/bookings",
        "{business} yozuvni qabul qila olmadi: {service}, {when}. {note}",
        "{business} не может вас принять: {service}, {when}. {note}",
        "{business} could not accept your request: {service}, {when}. {note}",
    ),
    "BOOKING_CANCELLED": (
        "/account/bookings",
        "{business} yozuvni bekor qildi: {service}, {when}. {note}",
        "{business} отменяет запись: {service}, {when}. {note}",
        "{business} cancelled your appointment: {service}, {when}. {note}",
    ),
    "BOOKING_UNANSWERED": (
        "/account/bookings",
        "{business} soʻrovingizga javob bermadi: {service}, {when}. Yozuv yoʻq.",
        "{business} не ответили на запрос: {service}, {when}. Записи нет.",
        "{business} did not answer your request: {service}, {when}. You have no appointment.",
    ),
    "BOOKING_REMINDER": (
        "/account/bookings",
        "Eslatma: {business}, {service}, {when}.",
        "Напоминание: {business}, {service}, {when}.",
        "Reminder: {business}, {service}, {when}.",
    ),
    "REVIEW_INVITED": (
        "/account/bookings",
        "{business} sizga yoqdimi? Sharh qoldiring.",
        "Как вам {business}? Оставьте отзыв.",
        "How was {business}? Leave a review.",
    ),
    "REVIEW_ANSWERED": (
        "/account/reviews",
        "{business} sharhingizga javob berdi.",
        "{business}: ответ на ваш отзыв.",
        "{business} replied to your review.",
    ),
    "REVIEW_HIDDEN": (
        "/account/reviews",
        "{business} haqidagi sharhingiz yashirildi. {note}",
        "Ваш отзыв о {business} скрыт. {note}",
        "Your review of {business} was hidden. {note}",
    ),
    # To owners
    "BOOKING_REQUESTED": (
        "/business/appointments",
        "Yangi yozuv soʻrovi, {business}: {customer}, {service}, {when}.",
        "Новый запрос на запись, {business}: {customer}, {service}, {when}.",
        "New booking request, {business}: {customer}, {service}, {when}.",
    ),
    "BOOKING_WITHDRAWN": (
        "/business/appointments",
        "Mijoz yozuvni bekor qildi, {business}: {customer}, {service}, {when}.",
        "Клиент отменил запись, {business}: {customer}, {service}, {when}.",
        "A customer cancelled, {business}: {customer}, {service}, {when}.",
    ),
    "REVIEW_RECEIVED": (
        "/business/reviews",
        "{business} uchun yangi sharh, baho {rating}.",
        "Новый отзыв о {business}, оценка {rating}.",
        "New review of {business}, rating {rating}.",
    ),
    "BUSINESS_PUBLISHED": (
        "/business/businesses",
        "{business} endi hammaga ochiq.",
        "{business}: страница опубликована.",
        "{business} is now public.",
    ),
    "BUSINESS_HIDDEN": (
        "/business/businesses",
        "{business} yashirildi. {note}",
        "{business}: страница скрыта. {note}",
        "{business} was hidden. {note}",
    ),
    "BUSINESS_SUSPENDED": (
        "/business/businesses",
        "{business} toʻxtatildi. {note}",
        "{business}: страница заблокирована. {note}",
        "{business} was suspended. {note}",
    ),
    "CHANGE_APPROVED": (
        "/business/change-requests",
        "{business}: oʻzgarish tasdiqlandi.",
        "{business}: изменение одобрено.",
        "{business}: your change was approved.",
    ),
    "CHANGE_REJECTED": (
        "/business/change-requests",
        "{business}: oʻzgarish rad etildi. {note}",
        "{business}: изменение отклонено. {note}",
        "{business}: your change was refused. {note}",
    ),
    "CHANGE_QUESTION": (
        "/business/change-requests",
        "{business}: oʻzgarish boʻyicha savol bor. {note}",
        "{business}: вопрос по изменению. {note}",
        "{business}: a question about your change. {note}",
    ),
    "PAYMENT_CONFIRMED": (
        "/business/subscription",
        "{business}: toʻlov qabul qilindi, {amount} soʻm.",
        "{business}: оплата получена, {amount} сум.",
        "{business}: payment received, {amount} UZS.",
    ),
    "PLAN_ENDING": (
        "/business/subscription",
        "{business}: {plan} tarifi {when} tugaydi.",
        "{business}: тариф {plan} закончится {when}.",
        "{business}: the {plan} plan ends on {when}.",
    ),
    "PLAN_ENDED": (
        "/business/subscription",
        "{business}: {plan} tarifi tugadi. Sahifangiz ochiq qoladi.",
        "{business}: тариф {plan} закончился. Страница остаётся открытой.",
        "{business}: the {plan} plan has ended. Your page stays public.",
    ),
    "CAMPAIGN_APPROVED": (
        "/business/promotions",
        "{business}: “{campaign}” reklamasi tasdiqlandi. Endi toʻlash mumkin.",
        "{business}: реклама «{campaign}» одобрена. Её можно оплатить.",
        "{business}: the campaign “{campaign}” was approved. You can pay for it now.",
    ),
    "CAMPAIGN_REJECTED": (
        "/business/promotions",
        "{business}: “{campaign}” reklamasi rad etildi. {note}",
        "{business}: реклама «{campaign}» отклонена. {note}",
        "{business}: the campaign “{campaign}” was refused. {note}",
    ),
    "CAMPAIGN_STOPPED": (
        "/business/promotions",
        "{business}: “{campaign}” reklamasi toʻxtatildi. {note}",
        "{business}: реклама «{campaign}» остановлена. {note}",
        "{business}: the campaign “{campaign}” was stopped. {note}",
    ),
    # To the Super Admin
    "ADMIN_CHANGE": (
        "/admin/change-requests",
        "Oʻzgarish soʻrovi: {business}.",
        "Запрос на изменение: {business}.",
        "Change request: {business}.",
    ),
    "ADMIN_WITHHELD": (
        "/admin/businesses?withheld=true",
        "Tekshirish kerak: {business}.",
        "Нужна проверка: {business}.",
        "Held for checking: {business}.",
    ),
    "ADMIN_CAMPAIGN": (
        "/admin/advertisements?status=PENDING",
        "Reklama tekshiruvni kutmoqda: {business}, “{campaign}”.",
        "Реклама ждёт проверки: {business}, «{campaign}».",
        "Campaign to review: {business}, “{campaign}”.",
    ),
    "ADMIN_REVIEW": (
        "/admin/reviews?status=PENDING",
        "Sharh tekshiruvni kutmoqda: {business}.",
        "Отзыв ждёт проверки: {business}.",
        "Review to check: {business}.",
    ),
    "ADMIN_REPORT": (
        "/admin/reports",
        "Yangi shikoyat: {business}.",
        "Новая жалоба: {business}.",
        "New report: {business}.",
    ),
}

# Worth a text message. The rest waits on the site, in Telegram and in email.
URGENT = {
    "BOOKING_CONFIRMED", "BOOKING_DECLINED", "BOOKING_CANCELLED", "BOOKING_UNANSWERED",
    "BOOKING_REMINDER", "BOOKING_REQUESTED", "BOOKING_WITHDRAWN",
}


def _value(value, language: str) -> str:
    if isinstance(value, dict):  # A name in every language.
        return value.get(language) or value["uz"]
    if isinstance(value, int):
        return f"{value:,}".replace(",", " ")
    try:
        return timezone.localtime(datetime.fromisoformat(value)).strftime("%d.%m.%Y %H:%M")
    except ValueError:
        return value


def render(kind: str, data: dict, language: str) -> tuple[str, str]:
    """The text and the page it leads to."""
    page, *texts = TEXTS[kind]
    values = defaultdict(str, {
        name: _value(value, language) if name != "note" else value for name, value in data.items()
    })
    return texts[LANGUAGES.index(language)].format_map(values).strip(), page
