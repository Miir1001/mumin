from rest_framework.generics import GenericAPIView, RetrieveAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.public import PublicView

from .selectors import interpret, search_businesses, suggest_names
from .serializers import BusinessDetailSerializer, BusinessSerializer, SearchParams

MAP_LIMIT = 1000


class BusinessSearch(PublicView, GenericAPIView):
    """Search, filter, sort and page through published businesses."""

    serializer_class = BusinessSerializer
    required_params: tuple[str, ...] = ()

    def get(self, request):
        params = SearchParams(data=request.query_params)
        for name in self.required_params:
            params.fields[name].required = True
        params.is_valid(raise_exception=True)
        params = self.prepare(params.validated_data)
        parsed = interpret(params)
        return self.respond(search_businesses(params, parsed), parsed)

    def prepare(self, params: dict) -> dict:
        return params

    def respond(self, found, parsed):
        page = self.paginate_queryset(found)
        response = self.get_paginated_response(self.get_serializer(page, many=True).data)
        # Lets the interface show how a phrase was understood.
        response.data["interpreted"] = {
            "words": parsed.words, "city": parsed.city, "district": parsed.district,
            "max_price": parsed.max_price, "open": parsed.open,
            "sort": parsed.sort or "recommended",
        }
        return response


class NearbyBusinesses(BusinessSearch):
    required_params = ("lat", "lng")

    def prepare(self, params):
        return {"radius": 5, "sort": "nearest", **params}


class MapBusinesses(BusinessSearch):
    """Everything inside the visible map, capped so a wide view stays light."""

    required_params = ("bbox",)

    def respond(self, found, parsed):
        results = self.get_serializer(found[:MAP_LIMIT], many=True).data
        total = found.count() if len(results) == MAP_LIMIT else len(results)
        return Response({"count": total, "results": results, "city": parsed.city})


class BusinessNames(PublicView, APIView):
    """Names to offer while someone types in the search box."""

    def get(self, request):
        params = SearchParams(data=request.query_params)
        params.is_valid(raise_exception=True)
        found = suggest_names(params.validated_data.get("q", ""), params.validated_data.get("city"))
        return Response([
            {
                "slug": b.slug, "name": b.name, "category_names": b.category.names,
                "district_names": b.location.district.names, "city_names": b.location.district.city.names,
                "is_sample": b.is_sample,
            }
            for b in found
        ])


class BusinessDetail(PublicView, RetrieveAPIView):
    serializer_class = BusinessDetailSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return search_businesses({}, interpret({})).prefetch_related("media", "employees__services", "offers")
