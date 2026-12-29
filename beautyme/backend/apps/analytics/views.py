from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.auth import IsBusinessOwner
from apps.administration.views import AdminView, valid
from apps.businesses.models import Business

from .reports import RANGES, business_report, owner_summary, platform_report


class Range(serializers.Serializer):
    days = serializers.ChoiceField(list(RANGES), default=30)


class OwnerSummary(APIView):
    permission_classes = [IsBusinessOwner]

    def get(self, request):
        return Response(owner_summary(Business.objects.managed_by(request.user)))


class BusinessAnalytics(APIView):
    """Totals for everyone. The plan decides about ranges, the chart and the comparison."""

    permission_classes = [IsBusinessOwner]

    def get(self, request, pk):
        business = get_object_or_404(Business.objects.managed_by(request.user), pk=pk)
        days = valid(Range, request.query_params).validated_data["days"]
        return Response(business_report(business, days))


class PlatformAnalytics(AdminView, APIView):
    def get(self, request):
        return Response(platform_report(valid(Range, request.query_params).validated_data["days"]))
