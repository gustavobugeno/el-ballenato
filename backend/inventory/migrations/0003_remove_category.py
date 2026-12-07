from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("inventory", "0002_remove_product_fecha_ingreso_and_more"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="product",
            name="category",
        ),
        migrations.DeleteModel(
            name="Category",
        ),
    ]
