from datetime import date, timedelta
from uuid import UUID

from django.db.models import F, Prefetch, Q
from django.utils import timezone
from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Batch, Movement, Product
from .serializers import (
    MovementEditRequestSerializer,
    MovementSerializer,
    ProductSerializer,
    MovementVoidRequestSerializer,
)
from .services import create_movement, edit_movement, void_movement


class ProductListCreateView(generics.ListCreateAPIView):
    serializer_class = ProductSerializer

    def get_queryset(self):
        queryset = Product.objects.prefetch_related(
            Prefetch(
                "lotes",
                queryset=Batch.objects.filter(stock_actual__gt=0).order_by(
                    F("fecha_vencimiento").asc(nulls_last=True),
                    "fecha_ingreso",
                ),
            )
        )
        search = self.request.query_params.get("search", "").strip()
        status = self.request.query_params.get("status")

        if search:
            queryset = queryset.filter(
                Q(nombre__icontains=search) | Q(proveedor__icontains=search)
            )
        today = timezone.localdate()
        if status == "low":
            queryset = queryset.filter(stock_actual__lte=F("stock_minimo"))
        elif status == "expired":
            queryset = queryset.filter(
                lotes__stock_actual__gt=0,
                lotes__fecha_vencimiento__lt=today,
            ).distinct()
        elif status == "expiring":
            queryset = queryset.filter(
                lotes__stock_actual__gt=0,
                lotes__fecha_vencimiento__gte=today,
                lotes__fecha_vencimiento__lt=today + timedelta(days=7),
            ).distinct()
        elif status:
            raise ValidationError({"status": "El filtro de estado no es válido."})

        return queryset.order_by("nombre")


class ProductDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Product.objects.prefetch_related(
        Prefetch(
            "lotes",
            queryset=Batch.objects.filter(stock_actual__gt=0).order_by(
                F("fecha_vencimiento").asc(nulls_last=True),
                "fecha_ingreso",
            ),
        )
    )
    serializer_class = ProductSerializer

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()
        if product.movements.exists() or product.lotes.exists():
            return Response(
                {"error": "No se puede eliminar un producto con movimientos registrados."},
                status=409,
            )
        product.delete()
        return Response(status=204)


class MovementListCreateView(generics.ListCreateAPIView):
    serializer_class = MovementSerializer

    def get_queryset(self):
        queryset = Movement.objects.select_related("product", "anulacion").prefetch_related(
            "lotes__batch", "ediciones"
        )
        product_id = self.request.query_params.get("productId")
        movement_type = self.request.query_params.get("type")
        raw_limit = self.request.query_params.get("limit", "50")
        raw_offset = self.request.query_params.get("offset", "0")
        raw_start_date = self.request.query_params.get("fechaDesde")
        raw_end_date = self.request.query_params.get("fechaHasta")

        if product_id:
            try:
                UUID(product_id)
            except ValueError as exc:
                raise ValidationError({"productId": "El producto no es válido."}) from exc
            queryset = queryset.filter(product_id=product_id)
        if movement_type:
            if movement_type not in Movement.Type.values:
                raise ValidationError({"type": "El tipo de movimiento no es válido."})
            queryset = queryset.filter(type=movement_type)
        try:
            start_date = date.fromisoformat(raw_start_date) if raw_start_date else None
            end_date = date.fromisoformat(raw_end_date) if raw_end_date else None
        except ValueError as exc:
            raise ValidationError(
                {"fecha": "Las fechas deben tener el formato AAAA-MM-DD."}
            ) from exc
        if start_date and end_date and start_date > end_date:
            raise ValidationError(
                {"fecha": "La fecha inicial no puede ser posterior a la fecha final."}
            )
        if start_date:
            queryset = queryset.filter(fecha__date__gte=start_date)
        if end_date:
            queryset = queryset.filter(fecha__date__lte=end_date)
        try:
            limit = int(raw_limit)
        except ValueError as exc:
            raise ValidationError({"limit": "El límite debe ser un número entero."}) from exc
        if limit < 1 or limit > 100:
            raise ValidationError({"limit": "El límite debe estar entre 1 y 100."})
        try:
            offset = int(raw_offset)
        except ValueError as exc:
            raise ValidationError({"offset": "El desplazamiento debe ser un número entero."}) from exc
        if offset < 0:
            raise ValidationError({"offset": "El desplazamiento no puede ser negativo."})

        self.limit = limit
        self.offset = offset
        return queryset.order_by("-fecha")

    def filter_queryset(self, queryset):
        return super().filter_queryset(queryset)[self.offset : self.offset + self.limit]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        movement_data = {
            **serializer.validated_data,
            "usuario": request.user.get_username(),
        }
        movement = create_movement(movement_data)
        return Response(self.get_serializer(movement).data, status=201)


class MovementDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Movement.objects.select_related("product", "anulacion").prefetch_related(
        "lotes__batch", "ediciones"
    )
    serializer_class = MovementSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def partial_update(self, request, *args, **kwargs):
        movement = self.get_object()
        serializer = MovementEditRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        movement = edit_movement(
            movement,
            serializer.validated_data["cantidad"],
            serializer.validated_data["comentario"],
            request.user.get_username(),
        )
        movement = self.get_queryset().get(pk=movement.pk)
        return Response(self.get_serializer(movement).data)

    def destroy(self, request, *args, **kwargs):
        movement = self.get_object()
        serializer = MovementVoidRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        movement = void_movement(
            movement,
            serializer.validated_data["comentario"],
            request.user.get_username(),
        )
        movement = self.get_queryset().get(pk=movement.pk)
        return Response(self.get_serializer(movement).data)


class DashboardStatsView(APIView):
    def get(self, request):
        products = list(Product.objects.order_by("nombre"))
        today = timezone.localdate()
        seven_days = today + timedelta(days=7)

        low_stock = [
            product
            for product in products
            if product.stock_actual <= product.stock_minimo
        ]
        expired = Product.objects.filter(
            lotes__stock_actual__gt=0,
            lotes__fecha_vencimiento__lt=today,
        ).distinct().count()
        expiring = Product.objects.filter(
            lotes__stock_actual__gt=0,
            lotes__fecha_vencimiento__gte=today,
            lotes__fecha_vencimiento__lt=seven_days,
        ).distinct().count()
        recent_movements = (
            Movement.objects.select_related("product", "anulacion")
            .prefetch_related("lotes__batch", "ediciones")
            .order_by("-fecha")[:8]
        )
        return Response(
            {
                "totals": {
                    "products": len(products),
                    "lowStock": len(low_stock),
                    "expired": expired,
                    "expiring": expiring,
                },
                "charts": {
                    "stockAvailable": [
                        {
                            "name": product.nombre,
                            "actual": float(product.stock_actual),
                            "minimo": float(product.stock_minimo),
                        }
                        for product in products
                    ],
                    "criticalProducts": [
                        {
                            "id": str(product.id),
                            "nombre": product.nombre,
                            "stockActual": float(product.stock_actual),
                            "stockMinimo": float(product.stock_minimo),
                            "unidadMedida": product.unidad_medida,
                        }
                        for product in low_stock
                    ],
                },
                "recentMovements": MovementSerializer(
                    recent_movements, many=True
                ).data,
            }
        )
