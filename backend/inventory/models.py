import uuid

from django.db import models
from django.utils import timezone


class Product(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    nombre = models.CharField(max_length=120, db_index=True)
    descripcion = models.TextField(blank=True, null=True)
    unidad_medida = models.CharField(max_length=30)
    stock_actual = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    stock_minimo = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    proveedor = models.CharField(max_length=120, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["nombre"]

    def __str__(self):
        return self.nombre


class Batch(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name="lotes",
    )
    cantidad_inicial = models.DecimalField(max_digits=12, decimal_places=3)
    stock_actual = models.DecimalField(max_digits=12, decimal_places=3)
    fecha_ingreso = models.DateField(default=timezone.localdate)
    fecha_vencimiento = models.DateField(blank=True, null=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["fecha_vencimiento", "fecha_ingreso"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(cantidad_inicial__gte=0),
                name="inventory_batch_initial_nonnegative",
            ),
            models.CheckConstraint(
                condition=models.Q(stock_actual__gte=0),
                name="inventory_batch_stock_nonnegative",
            ),
        ]

    def __str__(self):
        return f"Lote · {self.product.nombre} · {self.id}"


class Movement(models.Model):
    class Type(models.TextChoices):
        IN = "IN", "Entrada"
        OUT = "OUT", "Salida"
        ADJUST = "ADJUST", "Ajuste de stock"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name="movements",
    )
    type = models.CharField(max_length=6, choices=Type.choices)
    cantidad = models.DecimalField(max_digits=12, decimal_places=3)
    fecha = models.DateTimeField(default=timezone.now, db_index=True)
    fecha_vencimiento = models.DateField(blank=True, null=True, db_index=True)
    observacion = models.CharField(max_length=500, blank=True, null=True)
    usuario = models.CharField(max_length=120)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-fecha"]
        indexes = [
            models.Index(
                fields=["product", "fecha"],
                name="inventory_m_product_6dab6d_idx",
            ),
        ]

    def __str__(self):
        return f"{self.get_type_display()} · {self.product.nombre} · {self.cantidad}"


class MovementAllocation(models.Model):
    movement = models.ForeignKey(
        Movement,
        on_delete=models.CASCADE,
        related_name="lotes",
    )
    batch = models.ForeignKey(
        Batch,
        on_delete=models.PROTECT,
        related_name="movimientos",
    )
    cantidad = models.DecimalField(max_digits=12, decimal_places=3)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["movement", "batch"],
                name="inventory_movement_batch_unique",
            ),
            models.CheckConstraint(
                condition=models.Q(cantidad__gt=0),
                name="inventory_allocation_quantity_positive",
            ),
        ]

    def __str__(self):
        return f"{self.movement_id} · {self.batch_id} · {self.cantidad}"


class MovementEdit(models.Model):
    movement = models.ForeignKey(
        Movement,
        on_delete=models.CASCADE,
        related_name="ediciones",
    )
    cantidad_anterior = models.DecimalField(max_digits=12, decimal_places=3)
    cantidad_nueva = models.DecimalField(max_digits=12, decimal_places=3)
    comentario = models.CharField(max_length=500)
    usuario = models.CharField(max_length=120)
    fecha = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-fecha", "-id"]


class MovementVoid(models.Model):
    movement = models.OneToOneField(
        Movement,
        on_delete=models.CASCADE,
        related_name="anulacion",
    )
    comentario = models.CharField(max_length=500)
    usuario = models.CharField(max_length=120)
    fecha = models.DateTimeField(default=timezone.now)
