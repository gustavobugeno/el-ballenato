from rest_framework import serializers

from django.db.models import F

from .models import (
    Batch,
    Movement,
    MovementAllocation,
    MovementEdit,
    MovementVoid,
    Product,
)


class BatchSerializer(serializers.ModelSerializer):
    stockActual = serializers.DecimalField(
        source="stock_actual", max_digits=12, decimal_places=3, read_only=True
    )
    fechaIngreso = serializers.DateField(source="fecha_ingreso", read_only=True)
    fechaVencimiento = serializers.DateField(
        source="fecha_vencimiento", read_only=True
    )

    class Meta:
        model = Batch
        fields = ["id", "stockActual", "fechaIngreso", "fechaVencimiento"]


class ProductSerializer(serializers.ModelSerializer):
    descripcion = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, max_length=5000
    )
    unidadMedida = serializers.CharField(source="unidad_medida")
    stockActual = serializers.DecimalField(
        source="stock_actual", max_digits=12, decimal_places=3, read_only=True
    )
    stockMinimo = serializers.DecimalField(
        source="stock_minimo", max_digits=12, decimal_places=3, min_value=0
    )
    lotes = serializers.SerializerMethodField()
    fechaVencimiento = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "nombre",
            "descripcion",
            "unidadMedida",
            "stockActual",
            "stockMinimo",
            "lotes",
            "fechaVencimiento",
            "proveedor",
            "createdAt",
            "updatedAt",
        ]

    def get_fechaVencimiento(self, product):
        batches = getattr(product, "_prefetched_objects_cache", {}).get("lotes")
        if batches is None:
            batches = product.lotes.filter(stock_actual__gt=0).order_by(
                F("fecha_vencimiento").asc(nulls_last=True),
                "fecha_ingreso",
            )
        for batch in batches:
            if batch.stock_actual > 0 and batch.fecha_vencimiento:
                return batch.fecha_vencimiento
        return None

    def get_lotes(self, product):
        batches = getattr(product, "_prefetched_objects_cache", {}).get("lotes")
        if batches is None:
            batches = product.lotes.filter(stock_actual__gt=0).order_by(
                F("fecha_vencimiento").asc(nulls_last=True),
                "fecha_ingreso",
            )
        return BatchSerializer(
            [batch for batch in batches if batch.stock_actual > 0], many=True
        ).data


class MovementProductSerializer(serializers.ModelSerializer):
    unidadMedida = serializers.CharField(source="unidad_medida", read_only=True)

    class Meta:
        model = Product
        fields = ["id", "nombre", "unidadMedida"]


class MovementBatchSerializer(serializers.ModelSerializer):
    loteId = serializers.UUIDField(source="batch_id", read_only=True)
    cantidad = serializers.DecimalField(
        max_digits=12, decimal_places=3, read_only=True
    )
    fechaVencimiento = serializers.DateField(
        source="batch.fecha_vencimiento", read_only=True
    )

    class Meta:
        model = MovementAllocation
        fields = ["loteId", "cantidad", "fechaVencimiento"]


class MovementEditSerializer(serializers.ModelSerializer):
    cantidadAnterior = serializers.DecimalField(
        source="cantidad_anterior", max_digits=12, decimal_places=3, read_only=True
    )
    cantidadNueva = serializers.DecimalField(
        source="cantidad_nueva", max_digits=12, decimal_places=3, read_only=True
    )

    class Meta:
        model = MovementEdit
        fields = ["cantidadAnterior", "cantidadNueva", "comentario", "usuario", "fecha"]


class MovementVoidSerializer(serializers.ModelSerializer):
    class Meta:
        model = MovementVoid
        fields = ["comentario", "usuario", "fecha"]


class MovementSerializer(serializers.ModelSerializer):
    productId = serializers.PrimaryKeyRelatedField(
        source="product",
        queryset=Product.objects.all(),
        pk_field=serializers.UUIDField(),
    )
    product = MovementProductSerializer(read_only=True)
    fechaVencimiento = serializers.DateField(
        source="fecha_vencimiento", required=False, allow_null=True
    )
    lotes = MovementBatchSerializer(many=True, read_only=True)
    ediciones = MovementEditSerializer(many=True, read_only=True)
    anulacion = MovementVoidSerializer(read_only=True, allow_null=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    observacion = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=500)
    usuario = serializers.CharField(max_length=120, read_only=True)

    class Meta:
        model = Movement
        fields = [
            "id",
            "productId",
            "product",
            "type",
            "cantidad",
            "fecha",
            "fechaVencimiento",
            "lotes",
            "ediciones",
            "anulacion",
            "observacion",
            "usuario",
            "createdAt",
        ]
        read_only_fields = ["id", "created_at"]

    def validate(self, attrs):
        quantity = attrs.get("cantidad")
        movement_type = attrs.get("type")
        if quantity is None or movement_type is None:
            return attrs
        if movement_type == Movement.Type.ADJUST and quantity == 0:
            raise serializers.ValidationError(
                {"cantidad": "El ajuste debe ser distinto de cero."}
            )
        if movement_type != Movement.Type.ADJUST and quantity <= 0:
            raise serializers.ValidationError(
                {"cantidad": "La cantidad debe ser mayor que cero."}
            )
        if (
            movement_type == Movement.Type.OUT
            or (movement_type == Movement.Type.ADJUST and quantity < 0)
        ) and attrs.get("fecha_vencimiento"):
            raise serializers.ValidationError(
                {
                    "fechaVencimiento":
                        "La caducidad se registra en entradas o ajustes de aumento."
                }
            )
        return attrs


class MovementEditRequestSerializer(serializers.Serializer):
    cantidad = serializers.DecimalField(max_digits=12, decimal_places=3)
    comentario = serializers.CharField(
        max_length=500, allow_blank=False, trim_whitespace=True
    )

    def validate_comentario(self, value):
        if not value:
            raise serializers.ValidationError("El comentario es obligatorio.")
        return value


class MovementVoidRequestSerializer(serializers.Serializer):
    comentario = serializers.CharField(
        max_length=500, allow_blank=False, trim_whitespace=True
    )

    def validate_comentario(self, value):
        if not value:
            raise serializers.ValidationError("El motivo de anulación es obligatorio.")
        return value
