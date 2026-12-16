from decimal import Decimal

from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from .models import (
    Batch,
    Movement,
    MovementAllocation,
    MovementEdit,
    MovementVoid,
    Product,
)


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


@transaction.atomic
def edit_movement(movement, cantidad, comentario, usuario):
    try:
        product = Product.objects.select_for_update().get(pk=movement.product_id)
        movement = Movement.objects.select_for_update().get(pk=movement.pk)
    except (Product.DoesNotExist, Movement.DoesNotExist) as exc:
        raise NotFound("Movimiento no encontrado.") from exc

    old_quantity = movement.cantidad
    if MovementVoid.objects.filter(movement=movement).exists():
        raise ValidationError({"movement": "No se puede editar un movimiento anulado."})
    if cantidad == 0:
        raise ValidationError({"cantidad": "La cantidad debe ser distinta de cero."})

    impact_sign = (
        1 if movement.type == Movement.Type.IN
        else -1 if movement.type == Movement.Type.OUT
        else (1 if old_quantity > 0 else -1)
    )
    if movement.type != Movement.Type.ADJUST and cantidad <= 0:
        raise ValidationError({"cantidad": "La cantidad debe ser mayor que cero."})
    if movement.type == Movement.Type.ADJUST and (cantidad > 0) != (old_quantity > 0):
        raise ValidationError(
            {"cantidad": "No se puede cambiar el sentido del ajuste al editarlo."}
        )

    quantity_difference = abs(cantidad) - abs(old_quantity)
    if quantity_difference:
        allocations = list(
            MovementAllocation.objects.select_for_update()
            .filter(movement=movement)
            .select_related("batch")
            .order_by("batch__fecha_vencimiento", "batch__fecha_ingreso", "batch_id")
        )
        if impact_sign > 0 and quantity_difference > 0:
            if allocations:
                allocation = allocations[0]
                batch = Batch.objects.select_for_update().get(pk=allocation.batch_id)
                batch.cantidad_inicial += quantity_difference
                batch.stock_actual += quantity_difference
                batch.save(update_fields=["cantidad_inicial", "stock_actual", "updated_at"])
                allocation.cantidad += quantity_difference
                allocation.save(update_fields=["cantidad"])
            else:
                batch = Batch.objects.create(
                    product=product,
                    cantidad_inicial=quantity_difference,
                    stock_actual=quantity_difference,
                    fecha_ingreso=timezone.localdate(movement.fecha),
                    fecha_vencimiento=movement.fecha_vencimiento,
                )
                MovementAllocation.objects.create(
                    movement=movement, batch=batch, cantidad=quantity_difference
                )
        elif impact_sign > 0:
            remaining = -quantity_difference
            for allocation in allocations:
                batch = Batch.objects.select_for_update().get(pk=allocation.batch_id)
                reduction = min(allocation.cantidad, remaining)
                if batch.stock_actual < reduction:
                    raise ValidationError(
                        {"cantidad": "No se puede reducir el ingreso: parte de ese lote ya fue utilizada."}
                    )
                batch.stock_actual -= reduction
                batch.cantidad_inicial -= reduction
                batch.save(update_fields=["cantidad_inicial", "stock_actual", "updated_at"])
                allocation.cantidad -= reduction
                if allocation.cantidad:
                    allocation.save(update_fields=["cantidad"])
                else:
                    allocation.delete()
                remaining -= reduction
                if not remaining:
                    break
            if remaining:
                raise ValidationError(
                    {"cantidad": "No se puede reducir el ingreso por debajo de lo asignado al lote."}
                )
        elif quantity_difference > 0:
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
            if quantity_difference > sum(
                (batch.stock_actual for batch in batches), start=Decimal("0")
            ):
                raise ValidationError({"cantidad": "La salida supera el stock disponible."})

            remaining = quantity_difference
            for batch in batches:
                allocated = min(batch.stock_actual, remaining)
                if allocated:
                    batch.stock_actual -= allocated
                    batch.save(update_fields=["stock_actual", "updated_at"])
                    allocation, created = MovementAllocation.objects.get_or_create(
                        movement=movement,
                        batch=batch,
                        defaults={"cantidad": allocated},
                    )
                    if not created:
                        allocation.cantidad += allocated
                        allocation.save(update_fields=["cantidad"])
                    remaining -= allocated
                if not remaining:
                    break
        else:
            remaining = -quantity_difference
            for allocation in allocations:
                restoration = min(allocation.cantidad, remaining)
                batch = Batch.objects.select_for_update().get(pk=allocation.batch_id)
                batch.stock_actual += restoration
                batch.save(update_fields=["stock_actual", "updated_at"])
                allocation.cantidad -= restoration
                if allocation.cantidad:
                    allocation.save(update_fields=["cantidad"])
                else:
                    allocation.delete()
                remaining -= restoration
                if not remaining:
                    break
            if remaining:
                raise ValidationError(
                    {"cantidad": "No se puede reducir la salida por debajo de lo asignado a sus lotes."}
                )

        product.stock_actual += Decimal(impact_sign) * quantity_difference
        product.save(update_fields=["stock_actual", "updated_at"])

    MovementEdit.objects.create(
        movement=movement,
        cantidad_anterior=old_quantity,
        cantidad_nueva=cantidad,
        comentario=comentario,
        usuario=usuario,
    )
    movement.cantidad = cantidad
    movement.save(update_fields=["cantidad"])
    return movement


@transaction.atomic
def void_movement(movement, comentario, usuario):
    try:
        product = Product.objects.select_for_update().get(pk=movement.product_id)
        movement = Movement.objects.select_for_update().get(pk=movement.pk)
    except (Product.DoesNotExist, Movement.DoesNotExist) as exc:
        raise NotFound("Movimiento no encontrado.") from exc

    if MovementVoid.objects.filter(movement=movement).exists():
        raise ValidationError({"movement": "Este movimiento ya está anulado."})

    allocations = list(
        MovementAllocation.objects.select_for_update()
        .filter(movement=movement)
        .order_by("batch_id")
    )
    quantity = abs(movement.cantidad)
    if allocations and sum(
        (allocation.cantidad for allocation in allocations),
        start=Decimal("0"),
    ) != quantity:
        raise ValidationError(
            {
                "movement":
                    "No se puede anular con seguridad: el movimiento no tiene asignaciones de lote completas."
            }
        )

    increases_stock = movement.type == Movement.Type.IN or (
        movement.type == Movement.Type.ADJUST and movement.cantidad > 0
    )
    if allocations:
        batches = {
            batch.pk: batch
            for batch in Batch.objects.select_for_update().filter(
                pk__in=[allocation.batch_id for allocation in allocations]
            )
        }

        for allocation in allocations:
            batch = batches[allocation.batch_id]
            if increases_stock:
                if (
                    batch.stock_actual < allocation.cantidad
                    or batch.cantidad_inicial < allocation.cantidad
                ):
                    raise ValidationError(
                        {
                            "movement":
                                "No se puede anular: parte del lote asociado ya fue utilizada."
                        }
                    )
                batch.stock_actual -= allocation.cantidad
                batch.cantidad_inicial -= allocation.cantidad
            else:
                if batch.stock_actual + allocation.cantidad > batch.cantidad_inicial:
                    raise ValidationError(
                        {
                            "movement":
                                "No se puede anular: el lote asociado no permite restaurar esa cantidad."
                        }
                    )
                batch.stock_actual += allocation.cantidad
            batch.save(update_fields=["cantidad_inicial", "stock_actual", "updated_at"])
    elif increases_stock:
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
        if quantity > sum((batch.stock_actual for batch in batches), start=Decimal("0")):
            raise ValidationError(
                {"movement": "No se puede anular: no hay stock disponible para revertir el ingreso."}
            )
        remaining = quantity
        for batch in batches:
            reduction = min(batch.stock_actual, remaining)
            batch.stock_actual -= reduction
            batch.cantidad_inicial -= reduction
            batch.save(update_fields=["cantidad_inicial", "stock_actual", "updated_at"])
            remaining -= reduction
            if not remaining:
                break
    else:
        Batch.objects.create(
            product=product,
            cantidad_inicial=quantity,
            stock_actual=quantity,
            fecha_ingreso=timezone.localdate(movement.fecha),
            fecha_vencimiento=movement.fecha_vencimiento,
        )

    product.stock_actual += -quantity if increases_stock else quantity
    product.save(update_fields=["stock_actual", "updated_at"])
    MovementVoid.objects.create(
        movement=movement,
        comentario=comentario,
        usuario=usuario,
    )
    return movement
