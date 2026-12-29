from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.auth import IsBusinessOwner
from apps.notifications.service import notify_admin

from .changes import clean_value, snapshot
from .models import Business, BusinessChangeRequest, BusinessOwner
from .owner_views import NotEditable, lock_editable

Field = BusinessChangeRequest.Field
Status = BusinessChangeRequest.Status


class ChangeRequestSerializer(serializers.ModelSerializer):
    business_id = serializers.IntegerField(read_only=True)
    business_name = serializers.CharField(source="business.name", read_only=True)

    class Meta:
        model = BusinessChangeRequest
        fields = ["id", "business_id", "business_name", "field_name", "old_value", "new_value",
                  "status", "review_note", "owner_note", "created_at", "reviewed_at"]


class ChangeInput(serializers.Serializer):
    field = serializers.ChoiceField(Field.choices)
    value = serializers.DictField()


class RequestChange(APIView):
    """Asks for a sensitive edit. Nothing public changes yet."""

    permission_classes = [IsBusinessOwner]

    @transaction.atomic
    def post(self, request, pk):
        business = lock_editable(request.user, pk)
        if business.publication_status == Business.Status.DRAFT:
            raise NotEditable("Edit the draft directly.", code="still_draft")
        data = ChangeInput(data=request.data)
        data.is_valid(raise_exception=True)
        field = data.validated_data["field"]
        if field in (Field.OWNERSHIP, Field.IDENTITY) and not business.owners.filter(
            user=request.user, is_active=True, ownership_role=BusinessOwner.Role.PRIMARY
        ).exists():
            raise ValidationError({"field": "Only the primary owner."}, code="primary_only")
        value = clean_value(field, data.validated_data["value"])
        old = snapshot(business)[field]
        same = old is not None and all(old.get(name) == item for name, item in value.items())
        if same or (field == Field.IDENTITY and business.is_identity_verified):
            raise ValidationError({"field": "Nothing to change."}, code="no_change")
        if business.change_requests.filter(
            field_name=field, status__in=BusinessChangeRequest.OPEN
        ).exists():
            raise ValidationError({"field": "Already requested."}, code="already_requested")
        change = BusinessChangeRequest.objects.create(
            business=business, requested_by=request.user, field_name=field,
            old_value=old, new_value=value,
        )
        notify_admin("ADMIN_CHANGE", business=business.name)
        return Response(ChangeRequestSerializer(change).data, status=201)


class OwnChangeRequests(ListAPIView):
    permission_classes = [IsBusinessOwner]
    serializer_class = ChangeRequestSerializer

    def get_queryset(self):
        return BusinessChangeRequest.objects.filter(
            business__in=Business.objects.managed_by(self.request.user).values("pk")
        ).select_related("business")


class ChangeReply(serializers.Serializer):
    owner_note = serializers.CharField(min_length=2, max_length=1000)


class OwnChangeRequest(APIView):
    permission_classes = [IsBusinessOwner]

    def _open(self, request, pk) -> BusinessChangeRequest:
        change = get_object_or_404(
            BusinessChangeRequest.objects.select_for_update().filter(
                business__in=Business.objects.managed_by(request.user).values("pk")
            ), pk=pk,
        )
        if change.status not in BusinessChangeRequest.OPEN:
            raise NotEditable("Already decided.", code="already_decided")
        return change

    @transaction.atomic
    def patch(self, request, pk):
        """Answers a question from the Super Admin and puts the request back in the queue."""
        change = self._open(request, pk)
        data = ChangeReply(data=request.data)
        data.is_valid(raise_exception=True)
        change.owner_note = data.validated_data["owner_note"]
        change.status = Status.PENDING
        change.save(update_fields=["owner_note", "status"])
        return Response(ChangeRequestSerializer(change).data)

    @transaction.atomic
    def delete(self, request, pk):
        change = self._open(request, pk)
        change.status = Status.CANCELLED
        change.save(update_fields=["status"])
        return Response(status=204)
