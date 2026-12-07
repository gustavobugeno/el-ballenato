import uuid

from django.db import migrations, models
import django.db.models.deletion
import django.utils.timezone


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Category",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("nombre", models.CharField(max_length=80, unique=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "verbose_name": "categoría",
                "verbose_name_plural": "categorías",
                "ordering": ["nombre"],
            },
        ),
        migrations.CreateModel(
            name="Product",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("nombre", models.CharField(db_index=True, max_length=120)),
                ("descripcion", models.TextField(blank=True, null=True)),
                ("unidad_medida", models.CharField(max_length=30)),
                ("stock_actual", models.DecimalField(decimal_places=3, default=0, max_digits=12)),
                ("stock_minimo", models.DecimalField(decimal_places=3, default=0, max_digits=12)),
                ("fecha_ingreso", models.DateField()),
                ("fecha_vencimiento", models.DateField(blank=True, db_index=True, null=True)),
                ("proveedor", models.CharField(blank=True, max_length=120, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "category",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="products",
                        to="inventory.category",
                    ),
                ),
            ],
            options={"ordering": ["nombre"]},
        ),
        migrations.CreateModel(
            name="Movement",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("type", models.CharField(choices=[("IN", "Entrada"), ("OUT", "Salida")], max_length=3)),
                ("cantidad", models.DecimalField(decimal_places=3, max_digits=12)),
                ("fecha", models.DateTimeField(db_index=True, default=django.utils.timezone.now)),
                ("fecha_vencimiento", models.DateField(blank=True, db_index=True, null=True)),
                ("observacion", models.CharField(blank=True, max_length=500, null=True)),
                ("usuario", models.CharField(max_length=120)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "product",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="movements",
                        to="inventory.product",
                    ),
                ),
            ],
            options={"ordering": ["-fecha"]},
        ),
        migrations.AddIndex(
            model_name="movement",
            index=models.Index(fields=["product", "fecha"], name="inventory_m_product_6dab6d_idx"),
        ),
    ]
