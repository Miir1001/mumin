from rest_framework import serializers
from rest_framework.generics import ListAPIView

from apps.public import PublicView

from .models import City, District


class PointSerializerMixin(serializers.ModelSerializer):
    lat = serializers.FloatField(source="centre.y")
    lng = serializers.FloatField(source="centre.x")
    names = serializers.DictField(child=serializers.CharField())


class DistrictSerializer(PointSerializerMixin):
    class Meta:
        model = District
        fields = ["slug", "names", "lat", "lng"]


class CitySerializer(PointSerializerMixin):
    districts = DistrictSerializer(many=True)

    class Meta:
        model = City
        fields = ["slug", "names", "lat", "lng", "districts"]


class CityList(PublicView, ListAPIView):
    """Active cities with their districts."""

    queryset = City.objects.filter(is_active=True).prefetch_related("districts")
    serializer_class = CitySerializer
    pagination_class = None
