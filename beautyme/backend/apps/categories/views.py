from django.db.models import Count, Q
from rest_framework import serializers
from rest_framework.generics import ListAPIView

from apps.businesses.models import Business
from apps.public import PublicView

from .models import BusinessCategory


class CategorySerializer(serializers.ModelSerializer):
    names = serializers.DictField(child=serializers.CharField())
    business_count = serializers.IntegerField()

    class Meta:
        model = BusinessCategory
        fields = ["slug", "names", "business_count"]


class CategoryList(PublicView, ListAPIView):
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        published = Q(businesses__publication_status=Business.Status.PUBLISHED)
        return BusinessCategory.objects.filter(is_active=True, parent=None).annotate(
            business_count=Count("businesses", filter=published)
        )
