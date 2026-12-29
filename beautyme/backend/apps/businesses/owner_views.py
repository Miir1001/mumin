"""Endpoints for owners. Every query starts from Business.objects.managed_by(user)."""

import uuid

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.generics import (
    ListCreateAPIView,
    RetrieveUpdateDestroyAPIView,
    get_object_or_404,
)
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.auth import UploadThrottle
from apps.accounts.models import User

from .images import process_image
from .models import Business, BusinessMedia, BusinessOwner
from .owner_serializers import MediaSerializer, OwnerBusinessSerializer
from .publishing import missing_steps, publish

MAX_DRAFTS = 5
MAX_PHOTOS = {"INTERIOR": 10, "PORTFOLIO": 20}


class NotDraft(APIException):
    status_code = 409
    default_code = "not_draft"
    default_detail = "Only a draft can be changed here."


def owned(user):
    return Business.objects.managed_by(user).select_related(
        "category", "location__district"
    ).prefetch_related("services", "working_hours", "media", "flags")


def lock_draft(user, pk: int) -> Business:
    """Someone else's business looks the same as one that does not exist."""
    business = get_object_or_404(
        Business.objects.select_for_update(of=("self",)).filter(
            pk__in=Business.objects.managed_by(user).values("pk")
        ), pk=pk,
    )
    if business.publication_status != Business.Status.DRAFT:
        raise NotDraft()
    return business


class OwnerBusinesses(ListCreateAPIView):
    serializer_class = OwnerBusinessSerializer
    pagination_class = None

    def get_queryset(self):
        return owned(self.request.user).order_by("-updated_at")

    @transaction.atomic
    def perform_create(self, serializer):
        user = User.objects.select_for_update().get(pk=self.request.user.pk)
        drafts = Business.objects.managed_by(user).filter(publication_status=Business.Status.DRAFT)
        if drafts.count() >= MAX_DRAFTS:
            raise ValidationError({"name": "Finish or delete a draft first."}, code="too_many_drafts")
        data = serializer.validated_data
        business = Business.objects.create(
            name=data["name"], category=data["category"], description=data.get("description", ""),
            slug=f"draft-{uuid.uuid4().hex}",
        )
        BusinessOwner.objects.create(user=user, business=business)
        serializer.instance = business


class OwnerBusiness(RetrieveUpdateDestroyAPIView):
    """Each onboarding step saves its own fields with PATCH."""

    serializer_class = OwnerBusinessSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return owned(self.request.user)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        business = lock_draft(request.user, kwargs["pk"])
        serializer = self.get_serializer(business, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(self.get_serializer(self.get_object()).data)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        business = lock_draft(request.user, kwargs["pk"])
        business.publication_status = Business.Status.DELETED
        business.deleted_at = timezone.now()
        business.save()
        return Response(status=204)


class PublishBusiness(APIView):
    @transaction.atomic
    def post(self, request, pk):
        business = lock_draft(request.user, pk)
        if missing := missing_steps(business):
            return Response({
                "code": "incomplete",
                "errors": [{"field": item["step"], "code": item["code"]} for item in missing],
            }, status=400)
        publish(business)
        return Response(OwnerBusinessSerializer(owned(request.user).get(pk=pk)).data)


class MediaUpload(serializers.Serializer):
    kind = serializers.ChoiceField(BusinessMedia.Kind.choices)
    image = serializers.FileField()


class BusinessPhotos(APIView):
    parser_classes = [MultiPartParser]
    throttle_classes = [UploadThrottle]

    def post(self, request, pk):
        get_object_or_404(Business.objects.managed_by(request.user), pk=pk)
        upload = MediaUpload(data=request.data)
        upload.is_valid(raise_exception=True)
        kind = upload.validated_data["kind"]
        # Slow, so it runs before the row is locked.
        content, checksum = process_image(upload.validated_data["image"], kind)
        with transaction.atomic():
            business = lock_draft(request.user, pk)
            existing = business.media.filter(kind=kind)
            if kind in MAX_PHOTOS:
                if existing.count() >= MAX_PHOTOS[kind]:
                    raise ValidationError({"image": "Too many photos."}, code="too_many_photos")
            else:
                for old in existing:
                    remove_media(old)
            media = BusinessMedia.objects.create(
                business=business, kind=kind, image=content, checksum=checksum
            )
            if kind == BusinessMedia.Kind.COVER:
                business.cover_url = media.image.url
                business.save(update_fields=["cover_url", "updated_at"])
        return Response(MediaSerializer(media).data, status=201)


class BusinessPhoto(APIView):
    @transaction.atomic
    def delete(self, request, pk, media_pk):
        business = lock_draft(request.user, pk)
        media = get_object_or_404(business.media, pk=media_pk)
        if media.kind == BusinessMedia.Kind.COVER:
            business.cover_url = ""
            business.save(update_fields=["cover_url", "updated_at"])
        remove_media(media)
        return Response(status=204)


def remove_media(media: BusinessMedia) -> None:
    """Deletes the file only once the row is really gone."""
    storage, name = media.image.storage, media.image.name
    media.delete()
    transaction.on_commit(lambda: storage.delete(name))
