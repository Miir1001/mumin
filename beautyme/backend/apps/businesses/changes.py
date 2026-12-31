"""Sensitive edits: what they contain, and how an approved one is applied."""

from django.contrib.gis.geos import Point
from rest_framework import serializers
from rest_framework.exceptions import ValidationError

from apps.accounts.models import User
from apps.accounts.phone import PhoneField

from .models import Business, BusinessChangeRequest, BusinessLocation, BusinessOwner

Field = BusinessChangeRequest.Field


def location_value(location: dict) -> dict:
    """A validated location as it is stored in a request."""
    return {
        "district": location["district"].slug, "address": location["address"],
        "lat": round(location["point"].y, 6), "lng": round(location["point"].x, 6),
    }


def snapshot(business: Business) -> dict:
    """Current values, by requestable field."""
    place = getattr(business, "location", None)
    owner = business.owners.filter(
        is_active=True, ownership_role=BusinessOwner.Role.PRIMARY
    ).select_related("user").first()
    return {
        Field.NAME: {"name": business.name},
        Field.PHONE: {"phone": business.phone},
        Field.LOCATION: place and location_value(
            {"district": place.district, "address": place.address, "point": place.point}
        ),
        Field.OWNERSHIP: owner and {"phone": owner.user.phone_number, "name": owner.user.full_name},
        Field.IDENTITY: None,
    }


class NameValue(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=120)


class PhoneValue(serializers.Serializer):
    phone = PhoneField()


class IdentityValue(serializers.Serializer):
    """Checked by hand against the state register."""

    legal_name = serializers.CharField(min_length=2, max_length=200)
    tax_id = serializers.RegexField(r"^(\d{9}|\d{14})$", help_text="STIR or PINFL")


def clean_value(field: str, value) -> dict:
    """Validates the proposed value. Runs again on approval, since things may have changed."""
    from .owner_serializers import LocationSerializer

    kinds = {
        Field.NAME: NameValue, Field.PHONE: PhoneValue, Field.OWNERSHIP: PhoneValue,
        Field.IDENTITY: IdentityValue, Field.LOCATION: LocationSerializer,
    }
    serializer = kinds[field](data=value)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    return location_value(data) if field == Field.LOCATION else dict(data)


def find_owner(phone: str) -> User:
    user = User.objects.filter(
        phone_number=phone, role=User.Role.BUSINESS_OWNER, is_active=True,
        phone_verified_at__isnull=False,
    ).first()
    if user is None:
        raise ValidationError({"phone": "No such owner."}, code="no_such_owner")
    return user


def assign_owner(business: Business, user: User, role: str = BusinessOwner.Role.PRIMARY) -> None:
    """A new primary owner replaces the old one, who loses access."""
    if role == BusinessOwner.Role.PRIMARY:
        business.owners.filter(is_active=True, ownership_role=role).exclude(user=user).update(
            is_active=False
        )
    BusinessOwner.objects.update_or_create(
        business=business, user=user, defaults={"ownership_role": role, "is_active": True}
    )
    business.is_unclaimed = False
    business.save(update_fields=["is_unclaimed", "updated_at"])
    business.refresh_phone_verified()


def apply_change(change: BusinessChangeRequest) -> None:
    from apps.locations.models import District

    business, field = change.business, change.field_name
    value = clean_value(field, change.new_value)
    if field == Field.NAME:
        business.name = value["name"]
        business.save(update_fields=["name", "updated_at"])
    elif field == Field.PHONE:
        business.phone = value["phone"]
        business.save(update_fields=["phone", "updated_at"])
        business.refresh_phone_verified()
    elif field == Field.LOCATION:
        BusinessLocation.objects.filter(business=business).update(
            district=District.objects.get(slug=value["district"], city__is_active=True),
            address=value["address"], point=Point(value["lng"], value["lat"], srid=4326),
        )
    elif field == Field.OWNERSHIP:
        assign_owner(business, find_owner(value["phone"]))
        # The badge vouched for the previous owner.
        business.is_ownership_verified = False
        business.save(update_fields=["is_ownership_verified", "updated_at"])
    elif field == Field.IDENTITY:
        business.is_identity_verified = True
        business.save(update_fields=["is_identity_verified", "updated_at"])
    if hasattr(business, "location"):
        Business.objects.get(pk=business.pk).refresh_search_text()
