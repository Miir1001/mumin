from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.auth import IsCustomer
from apps.accounts.models import User
from apps.administration.views import valid
from apps.analytics.models import DailyStat
from apps.analytics.tracking import count
from apps.appointments.service import is_open_for_booking
from apps.businesses.models import Business, BusinessEmployee
from apps.businesses.selectors import interpret, search_businesses
from apps.businesses.serializers import BusinessSerializer

MAX_FAVORITES = 200


class TooMany(APIException):
    status_code = 409
    default_code = "too_many_favorites"


class Item(serializers.Serializer):
    business = serializers.SlugField(required=False)
    employee = serializers.IntegerField(required=False)

    def validate(self, attrs):
        if len(attrs) != 1:
            raise serializers.ValidationError("Either a business or an employee.")
        return attrs


class Favorites(APIView):
    """`GET ?ids=1` gives only what the hearts on the page need."""

    permission_classes = [IsCustomer]

    def get(self, request):
        mine = request.user.favorites
        public = Business.objects.published()
        if request.query_params.get("ids"):
            saved = public.filter(pk__in=mine.values("business"))
            return Response({
                "businesses": list(saved.values_list("slug", flat=True)),
                "employees": list(mine.exclude(employee=None).values_list("employee", flat=True)),
            })
        saved = mine.exclude(business=None).values_list("business", flat=True)
        order = {pk: at for at, pk in enumerate(saved)}
        found = sorted(
            search_businesses({}, interpret({})).filter(pk__in=order), key=lambda b: order[b.pk]
        )
        people = BusinessEmployee.objects.filter(
            pk__in=mine.values("employee"), business__in=public.values("pk")
        ).select_related("business__category").order_by("name", "pk")
        return Response({
            "businesses": [
                {**BusinessSerializer(b).data, "phone": b.phone, "can_book": is_open_for_booking(b)}
                for b in found
            ],
            "employees": [
                {"id": e.pk, "name": e.name, "specialty": e.specialty, "business_slug": e.business.slug,
                 "business_name": e.business.name}
                for e in people
            ],
        })

    @transaction.atomic
    def post(self, request):
        target = self.target(request)
        user = User.objects.select_for_update().get(pk=request.user.pk)
        if user.favorites.count() >= MAX_FAVORITES:
            raise TooMany()
        _, created = user.favorites.get_or_create(**target)
        business = target.get("business") or target["employee"].business
        if created and not business.owners.filter(user=user, is_active=True).exists():
            count([(business.pk, DailyStat.Kind.FAVORITE, "")])
        return Response(status=204)

    def delete(self, request):
        data = valid(Item, request.data).validated_data
        if "business" in data:
            request.user.favorites.filter(business__slug=data["business"]).delete()
        else:
            request.user.favorites.filter(employee=data["employee"]).delete()
        return Response(status=204)

    @staticmethod
    def target(request) -> dict:
        data = valid(Item, request.data).validated_data
        public = Business.objects.published()
        if "business" in data:
            return {"business": get_object_or_404(public, slug=data["business"])}
        return {"employee": get_object_or_404(
            BusinessEmployee.objects.select_related("business"),
            pk=data["employee"], business__in=public.values("pk"),
        )}
