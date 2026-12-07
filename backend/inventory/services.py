from decimal import Decimal

from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from .models import Batch, Movement, MovementAllocation, Product


@transaction.atomic
def create_movement(validated_data):
    movement_data = validated_data.copy()
    product = movement_data.pop("product")

    try:
        product = Product.objects.select_for_update().get(pk=product.pk)
    except Product.DoesNotExist as exc:
        raise NotFound("Producto no encontrado.") from exc

    quantity = movement_data["cantidad"]
    movement_type = movement_data["type"]
    movement_date = movement_data.get("fecha", timezone.now())
    allocations = []

    if movement_type == Movement.Type.IN or (
        movement_type == Movement.Type.ADJUST and quantity > 0
    ):
        batch = Batch.objects.create(
            product=product,
            cantidad_inicial=quantity,
            stock_actual=quantity,
            fecha_ingreso=timezone.localdate(movement_date),
            fecha_vencimiento=movement_data.get("fecha_vencimiento"),
        )
        allocations.append((batch, quantity))
        product.stock_actual += quantity
    elif movement_type == Movement.Type.OUT or (
        movement_type == Movement.Type.ADJUST and quantity < 0
    ):
        quantity_to_remove = abs(quantity)
        if quantity_to_remove > product.stock_actual:
            raise ValidationError({"cantidad": "La salida supera el stock disponible."})

        batches = list(
            Batch.objects.select_for_update()
            .filter(product=product, stock_actual__gt=0)
            .order_by(
                F("fecha_vencimiento").asc(nulls_last=True),
                "fecha_ingreso",
                "created_at",
                "id",
            )
        )
        available = sum(
            (batch.stock_actual for batch in batches),
            start=Decimal("0"),
        )
        if quantity_to_remove > available:
            raise ValidationError(
                {"cantidad": "El stock disponible no está asociado a lotes suficientes."}
            )

        remaining = quantity_to_remove
        for batch in batches:
            allocated = min(batch.stock_actual, remaining)
            if allocated:
                batch.stock_actual -= allocated
                batch.save(update_fields=["stock_actual", "updated_at"])
                allocations.append((batch, allocated))
                remaining -= allocated
            if not remaining:
                break
        product.stock_actual -= quantity_to_remove

    if not allocations:
        raise ValidationError({"cantidad": "El ajuste debe ser distinto de cero."})
    product.save(update_fields=["stock_actual", "updated_at"])
    movement = Movement.objects.create(product=product, **movement_data)
    MovementAllocation.objects.bulk_create(
        [
            MovementAllocation(movement=movement, batch=batch, cantidad=allocated)
            for batch, allocated in allocations
        ]
    )
    return movement
