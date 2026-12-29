from collections import defaultdict
from datetime import datetime, time, timedelta

from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.auth import IsBusinessOwner, IsCustomer, WriteThrottle
from apps.accounts.phone import normalize_phone
from apps.administration.models import platform_settings
from apps.administration.views import AdminView, valid
from apps.businesses.models import Business
from apps.businesses.owner_views import lock
from apps.public import PublicView
from apps.reviews.rules import reviewable

from .availability import free_times
from .models import Appointment
from .serializers import (
    BlockSerializer,
    BookingInput,
    BusinessAppointment,
    CustomerAppointment,
    Decision,
)
from .service import book, decide, is_open_for_booking, withdraw

MAX_BLOCKS = 100
# One screen of the calendar.
MAX_CALENDAR = timedelta(days=42)


class AvailabilityParams(serializers.Serializer):
    service = serializers.IntegerField()
    employee = serializers.IntegerField(required=False)


class Availability(PublicView, APIView):
    """Free times for every day that can be booked."""

    def get(self, request, slug):
        params = valid(AvailabilityParams, request.query_params).validated_data
        business = get_object_or_404(Business.objects.published(), slug=slug)
        service = get_object_or_404(business.services, pk=params["service"])
        employee = params.get("employee") and get_object_or_404(business.employees, pk=params["employee"])
        rules = platform_settings()
        days = defaultdict(list)
        if is_open_for_booking(business):
            for start in free_times(business, service, employee):
                days[timezone.localdate(start)].append(timezone.localtime(start).isoformat())
        today = timezone.localdate()
        return Response({
            "accepts_bookings": is_open_for_booking(business),
            "cancel_hours": rules["booking_cancel"],
            "days": [
                {"date": day, "times": days[day]}
                for day in (today + timedelta(days=n) for n in range(rules["booking_window"] + 1))
            ],
        })


class OwnAppointments(ListAPIView):
    """The customer's visits. `when=upcoming` or `past`."""

    permission_classes = [IsCustomer]
    throttle_classes = [WriteThrottle]
    serializer_class = CustomerAppointment

    def get_queryset(self):
        found = self.request.user.appointments.select_related(
            "business__category", "business__location"
        ).annotate(can_review=reviewable(self.request.user))
        ahead = Q(status__in=Appointment.OPEN, ends_at__gt=timezone.now())
        if self.request.query_params.get("when") == "upcoming":
            return found.filter(ahead)
        return found.exclude(ahead).order_by("-starts_at", "-id")

    def post(self, request):
        data = valid(BookingInput, request.data).validated_data
        business = get_object_or_404(Business.objects.published(), slug=data["business"])
        appointment = book(
            request.user, business.pk, data["service"], data["employee"], data["starts_at"],
            data["name"], data["note"],
        )
        return Response(CustomerAppointment(appointment).data, status=201)


class OwnAppointment(APIView):
    permission_classes = [IsCustomer]

    def delete(self, request, pk):
        withdraw(get_object_or_404(request.user.appointments, pk=pk).pk)
        return Response(status=204)


class ListParams(serializers.Serializer):
    business = serializers.IntegerField(required=False)
    status = serializers.ChoiceField(Appointment.Status.choices, required=False)
    q = serializers.CharField(max_length=100, required=False, allow_blank=True)


def narrowed(found, params: dict):
    for name in ("business", "status"):
        if params.get(name):
            found = found.filter(**{name: params[name]})
    if q := params.get("q", "").strip():
        found = found.filter(
            Q(customer_name__icontains=q) | Q(business__name__icontains=q)
            | Q(customer__phone_number=normalize_phone(q) or q)
        )
    # What needs an answer: the soonest first. Everything else: the latest first.
    if params.get("status") == "PENDING":
        return found.order_by("starts_at", "id")
    return found.order_by("-starts_at", "-id")


class BusinessVisits:
    """Appointments of the businesses this account manages."""

    permission_classes = [IsBusinessOwner]

    def managed(self):
        return Business.objects.managed_by(self.request.user)

    def appointments(self):
        return Appointment.objects.filter(business__in=self.managed().values("pk")).select_related(
            "business", "customer"
        )


class BusinessAppointments(BusinessVisits, ListAPIView):
    serializer_class = BusinessAppointment

    def get_queryset(self):
        return narrowed(self.appointments(), valid(ListParams, self.request.query_params).validated_data)


class Span(serializers.Serializer):
    start = serializers.DateField()
    end = serializers.DateField()

    def validate(self, attrs):
        if not timedelta() <= attrs["end"] - attrs["start"] <= MAX_CALENDAR:
            raise serializers.ValidationError({"end": "Out of range."}, code="date_out_of_range")
        return attrs


class Calendar(BusinessVisits, APIView):
    """Everything between two dates, for one business."""

    def get(self, request, pk):
        business = get_object_or_404(self.managed(), pk=pk)
        span = valid(Span, request.query_params).validated_data
        begins = timezone.make_aware(datetime.combine(span["start"], time.min))
        ends = timezone.make_aware(datetime.combine(span["end"] + timedelta(days=1), time.min))
        inside = {"starts_at__lt": ends, "ends_at__gt": begins}
        found = self.appointments().filter(business=business, **inside).exclude(
            status__in=[Appointment.Status.DECLINED, Appointment.Status.CANCELLED]
        )
        return Response({
            "accepts_bookings": business.accepts_bookings,
            "employees": [{"id": e.pk, "name": e.name} for e in business.employees.all()],
            "appointments": BusinessAppointment(found, many=True).data,
            "blocks": BlockSerializer(
                business.booking_blocks.filter(**inside).select_related("employee"), many=True
            ).data,
        })


class AppointmentCounts(BusinessVisits, APIView):
    def get(self, request):
        counts = dict(
            self.appointments().order_by().values_list("status").annotate(Count("pk"))
        )
        return Response({status: counts.get(status, 0) for status in Appointment.Status.values})


class DecideAppointment(BusinessVisits, APIView):
    def post(self, request, pk):
        appointment = get_object_or_404(self.appointments(), pk=pk)
        data = valid(Decision, request.data).validated_data
        return Response(BusinessAppointment(decide(appointment.pk, data["action"], data["reason"])).data)


class BookingSwitch(serializers.Serializer):
    accepts_bookings = serializers.BooleanField()


class Bookings(BusinessVisits, APIView):
    """Turns online booking on or off. Existing appointments stay."""

    @transaction.atomic
    def patch(self, request, pk):
        business = lock(request.user, pk)
        business.accepts_bookings = valid(BookingSwitch, request.data).validated_data["accepts_bookings"]
        business.save(update_fields=["accepts_bookings", "updated_at"])
        return Response(status=204)


class Blocks(BusinessVisits, APIView):
    @transaction.atomic
    def post(self, request, pk):
        business = lock(request.user, pk)
        data = valid(BlockSerializer, request.data, context={"business": business})
        if business.booking_blocks.filter(ends_at__gt=timezone.now()).count() >= MAX_BLOCKS:
            raise ValidationError({"starts_at": "Too many."}, code="too_many_blocks")
        return Response(BlockSerializer(data.save(business=business)).data, status=201)


class Block(BusinessVisits, APIView):
    def delete(self, request, pk, block_pk):
        business = get_object_or_404(self.managed(), pk=pk)
        get_object_or_404(business.booking_blocks, pk=block_pk).delete()
        return Response(status=204)


class AdminAppointments(AdminView, ListAPIView):
    serializer_class = BusinessAppointment

    def get_queryset(self):
        found = Appointment.objects.select_related("business", "customer")
        return narrowed(found, valid(ListParams, self.request.query_params).validated_data)
