from django.db.models import Count, Prefetch, Q
from rest_framework import serializers
from rest_framework.generics import ListAPIView

from apps.businesses.models import Business
from apps.public import PublicView

from .models import BusinessCategory


class SubcategorySerializer(serializers.ModelSerializer):
    names = serializers.DictField(child=serializers.CharField())

    class Meta:
        model = BusinessCategory
        fields = ["slug", "names"]


class CategorySerializer(SubcategorySerializer):
    children = SubcategorySerializer(many=True)
    business_count = serializers.IntegerField()

    class Meta:
        model = BusinessCategory
        fields = ["slug", "names", "business_count", "children"]


class CategoryList(PublicView, ListAPIView):
    """The launch categories. `?city=` counts the businesses of one city."""

    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        public = Business.Status.PUBLISHED
        city = self.request.query_params.get("city")
        here = Q(businesses__location__district__city__slug=city) if city else Q()
        here_below = Q(children__businesses__location__district__city__slug=city) if city else Q()
        active = BusinessCategory.objects.filter(is_active=True)
        return active.filter(parent=None).annotate(
            business_count=Count(
                "businesses", distinct=True, filter=Q(businesses__publication_status=public) & here
            ) + Count(
                "children__businesses", distinct=True, filter=Q(
                    children__is_active=True, children__businesses__publication_status=public
                ) & here_below,
            )
        ).prefetch_related(Prefetch("children", active))
