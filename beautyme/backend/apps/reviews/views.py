from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.auth import IsBusinessOwner, IsCustomer, WriteThrottle
from apps.administration.audit import record
from apps.administration.views import AdminView, valid
from apps.businesses.models import Business
from apps.notifications.service import notify, notify_admin, notify_managers
from apps.public import PublicView

from .models import BusinessReview, Report
from .rules import ReviewConflict, is_prohibited, refresh_rating, write_review
from .samples import sample_reviews
from .serializers import (
    AdminReport,
    AdminReview,
    NewReview,
    OwnerReview,
    OwnReview,
    PublicReview,
    ReportInput,
    ReviewInput,
)

Status = BusinessReview.Status


class BusinessReviews(PublicView, ListAPIView):
    serializer_class = PublicReview

    def get_queryset(self):
        business = get_object_or_404(Business.objects.published(), slug=self.kwargs["slug"])
        return business.reviews.filter(status=Status.PUBLISHED).select_related("customer", "appointment")

    def list(self, request, *args, **kwargs):
        sample = Business.objects.published().filter(slug=self.kwargs["slug"], is_sample=True).first()
        if sample:
            found = sample_reviews(sample)
            ratings = [sum(r["rating"] == stars for r in found) for stars in (5, 4, 3, 2, 1)]
            page = {"count": len(found), "page": 1, "page_count": 1}
            return Response({**page, "results": found, "ratings": ratings})
        response = super().list(request, *args, **kwargs)
        counts = dict(self.get_queryset().order_by().values_list("rating").annotate(Count("pk")))
        response.data["ratings"] = [counts.get(stars, 0) for stars in (5, 4, 3, 2, 1)]
        return response


class OwnReviews(ListAPIView):
    """The reviews this customer wrote."""

    permission_classes = [IsCustomer]
    throttle_classes = [WriteThrottle]
    serializer_class = OwnReview

    def get_queryset(self):
        return self.request.user.reviews.exclude(status=Status.REMOVED).select_related("business")

    def post(self, request):
        data = valid(NewReview, request.data).validated_data
        visit = get_object_or_404(request.user.appointments, pk=data["appointment"])
        review = write_review(request.user, visit.business_id, data["rating"], data["text"], visit.pk)
        return Response(OwnReview(review).data, status=201)


class OwnReviewItem(APIView):
    permission_classes = [IsCustomer]
    throttle_classes = [WriteThrottle]

    def mine(self, request, pk):
        return get_object_or_404(request.user.reviews.exclude(status=Status.REMOVED), pk=pk)

    def patch(self, request, pk):
        data = valid(ReviewInput, request.data).validated_data
        review = write_review(request.user, self.mine(request, pk).business_id, data["rating"], data["text"])
        return Response(OwnReview(review).data)

    @transaction.atomic
    def delete(self, request, pk):
        business = Business.objects.select_for_update().get(pk=self.mine(request, pk).business_id)
        review = self.mine(request, pk)
        if review.status == Status.HIDDEN:
            raise ReviewConflict(code="review_hidden")
        review.status = Status.REMOVED
        review.save(update_fields=["status", "updated_at"])
        refresh_rating(business)
        return Response(status=204)


class OwnerReviews(ListAPIView):
    """Published reviews of the businesses this account manages."""

    permission_classes = [IsBusinessOwner]
    serializer_class = OwnerReview

    def get_queryset(self):
        found = BusinessReview.objects.filter(
            status=Status.PUBLISHED,
            business__in=Business.objects.managed_by(self.request.user).values("pk"),
        ).select_related("business", "customer", "appointment")
        business = self.request.query_params.get("business", "")
        if business.isdecimal() and len(business) < 19:
            found = found.filter(business=int(business))
        return found.filter(reply="") if self.request.query_params.get("unanswered") else found


class Reply(serializers.Serializer):
    reply = serializers.CharField(max_length=1000, allow_blank=True)

    def validate_reply(self, text):
        if is_prohibited(text):
            raise serializers.ValidationError("Not allowed.", code="prohibited")
        return text


class OwnerReply(APIView):
    """Answers a review in public. An empty answer removes the old one."""

    permission_classes = [IsBusinessOwner]
    throttle_classes = [WriteThrottle]

    @transaction.atomic
    def post(self, request, pk):
        review = get_object_or_404(
            BusinessReview.objects.select_for_update(of=("self",)).select_related("business", "customer"),
            pk=pk, status=Status.PUBLISHED,
            business__in=Business.objects.managed_by(request.user).values("pk"),
        )
        text = valid(Reply, request.data).validated_data["reply"]
        first = text and not review.reply
        review.reply, review.replied_at = text, timezone.now() if text else None
        review.save(update_fields=["reply", "replied_at", "updated_at"])
        if first:
            notify([review.customer], "REVIEW_ANSWERED", business=review.business.name)
        return Response(status=204)


class Reports(APIView):
    """Anyone with an account may report a public business or review."""

    permission_classes = [IsCustomer]
    throttle_classes = [WriteThrottle]

    @transaction.atomic
    def post(self, request):
        data = valid(ReportInput, request.data).validated_data
        review = None
        if "review" in data:
            review = get_object_or_404(BusinessReview, pk=data["review"], status=Status.PUBLISHED)
        business = review.business if review else get_object_or_404(
            Business.objects.published(), slug=data["business"]
        )
        _, created = Report.objects.get_or_create(
            reporter=request.user, business=business, review=review, status=Report.Status.OPEN,
            defaults={"reason": data["reason"], "text": data["text"]},
        )
        if not created:
            raise ReviewConflict(code="already_reported")
        notify_admin("ADMIN_REPORT", business=business.name)
        return Response(status=204)


# --- Super Admin


class AdminReviews(AdminView, ListAPIView):
    serializer_class = AdminReview

    def get_queryset(self):
        found = BusinessReview.objects.select_related("business", "customer", "appointment")
        params = self.request.query_params
        if params.get("status") in Status.values:
            found = found.filter(status=params["status"])
        if params.get("rating") in ("1", "2", "3", "4", "5"):
            found = found.filter(rating=params["rating"])
        if q := params.get("q", "").strip()[:100]:
            found = found.filter(
                Q(business__name__icontains=q) | Q(customer__full_name__icontains=q) | Q(text__icontains=q)
            )
        return found


class ReviewAction(serializers.Serializer):
    action = serializers.ChoiceField(["publish", "hide"])
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        if attrs["action"] == "hide" and not attrs["note"]:
            raise serializers.ValidationError({"note": "Write a reason."}, code="required")
        return attrs


class ModerateReview(AdminView, APIView):
    ALLOWED = {
        "publish": ((Status.PENDING, Status.HIDDEN), Status.PUBLISHED),
        "hide": ((Status.PENDING, Status.PUBLISHED), Status.HIDDEN),
    }

    @transaction.atomic
    def post(self, request, pk):
        data = valid(ReviewAction, request.data).validated_data
        found = get_object_or_404(BusinessReview, pk=pk)
        business = Business.objects.select_for_update().get(pk=found.business_id)
        review = BusinessReview.objects.select_related("customer").get(pk=pk)
        before, after = self.ALLOWED[data["action"]]
        old = review.status
        if old not in before:
            raise ReviewConflict(code="wrong_status")
        review.status, review.review_note = after, data["note"]
        review.save(update_fields=["status", "review_note", "updated_at"])
        refresh_rating(business)
        if after == Status.HIDDEN:
            notify([review.customer], "REVIEW_HIDDEN", business=business.name, note=data["note"])
        elif old == Status.PENDING:
            notify_managers(business, "REVIEW_RECEIVED", rating=review.rating)
        record(request.user, f"review.{data['action']}", review, {
            "status": {"old": old, "new": after}
        }, data["note"])
        return Response(status=204)


class AdminReports(AdminView, ListAPIView):
    serializer_class = AdminReport

    def get_queryset(self):
        found = Report.objects.select_related("business", "reporter", "review")
        status = self.request.query_params.get("status")
        return found.filter(status=status) if status in Report.Status.values else found


class ReportDecision(serializers.Serializer):
    action = serializers.ChoiceField(["resolve", "dismiss"])
    note = serializers.CharField(min_length=2, max_length=500)


class DecideReport(AdminView, APIView):
    """Closes a report. Hiding the review or the business is a separate, logged step."""

    @transaction.atomic
    def post(self, request, pk):
        data = valid(ReportDecision, request.data).validated_data
        report = get_object_or_404(
            Report.objects.select_for_update(of=("self",)).select_related("business"), pk=pk
        )
        if report.status != Report.Status.OPEN:
            raise ReviewConflict(code="already_decided")
        report.status = Report.Status.RESOLVED if data["action"] == "resolve" else Report.Status.DISMISSED
        report.note, report.decided_at = data["note"], timezone.now()
        report.save()
        record(request.user, f"report.{data['action']}", report, {
            "status": {"old": Report.Status.OPEN, "new": report.status}
        }, data["note"])
        return Response(status=204)
