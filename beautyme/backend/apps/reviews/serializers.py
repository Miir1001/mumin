from rest_framework import serializers

from .models import BusinessReview, Report


def short_name(full_name: str) -> str:
    """"Dilnoza Yusupova" is shown to the public as "Dilnoza Y."."""
    first, *rest = full_name.split()
    return f"{first} {rest[-1][0]}." if rest else first


class ReviewInput(serializers.Serializer):
    rating = serializers.IntegerField(min_value=1, max_value=5)
    text = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")


class NewReview(ReviewInput):
    appointment = serializers.IntegerField()


class PublicReview(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    service_names = serializers.JSONField(source="appointment.service_names")

    class Meta:
        model = BusinessReview
        fields = ["id", "author", "service_names", "rating", "text", "reply", "created_at"]

    def get_author(self, review) -> str:
        return short_name(review.customer.full_name)


class OwnerReview(PublicReview):
    business_id = serializers.IntegerField()
    business_name = serializers.CharField(source="business.name")

    class Meta(PublicReview.Meta):
        fields = [*PublicReview.Meta.fields, "business_id", "business_name"]


class OwnReview(serializers.ModelSerializer):
    business_name = serializers.CharField(source="business.name")
    business_slug = serializers.CharField(source="business.slug")

    class Meta:
        model = BusinessReview
        fields = ["id", "business_name", "business_slug", "rating", "text", "reply", "status",
                  "review_note", "created_at"]


class AdminReview(OwnerReview):
    customer_name = serializers.CharField(source="customer.full_name")
    customer_phone = serializers.CharField(source="customer.phone_number")

    class Meta(OwnerReview.Meta):
        fields = [*OwnerReview.Meta.fields, "customer_name", "customer_phone", "status", "review_note"]


class ReportInput(serializers.Serializer):
    business = serializers.SlugField(required=False)
    review = serializers.IntegerField(required=False)
    reason = serializers.ChoiceField(Report.Reason.choices)
    text = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        if ("business" in attrs) == ("review" in attrs):
            raise serializers.ValidationError("Either a business or a review.")
        if attrs["reason"] == Report.Reason.OTHER and not attrs["text"]:
            raise serializers.ValidationError({"text": "Explain it."}, code="required")
        return attrs


class AdminReport(serializers.ModelSerializer):
    business_id = serializers.IntegerField()
    business_name = serializers.CharField(source="business.name")
    reporter_name = serializers.CharField(source="reporter.full_name")
    reporter_phone = serializers.CharField(source="reporter.phone_number")
    review = serializers.SerializerMethodField()

    class Meta:
        model = Report
        fields = ["id", "business_id", "business_name", "reporter_name", "reporter_phone", "review",
                  "reason", "text", "status", "note", "created_at"]

    def get_review(self, report) -> dict | None:
        review = report.review
        return review and {
            "id": review.pk, "rating": review.rating, "text": review.text, "status": review.status,
        }
