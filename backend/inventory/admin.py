from django.contrib import admin

from .models import Batch, Category, Movement, Product


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["nombre", "created_at"]
    search_fields = ["nombre"]


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = [
        "nombre",
        "category",
        "stock_actual",
        "stock_minimo",
    ]
    list_filter = ["category"]
    search_fields = ["nombre", "proveedor"]


@admin.register(Movement)
class MovementAdmin(admin.ModelAdmin):
    list_display = ["product", "type", "cantidad", "fecha", "usuario"]
    list_filter = ["type", "fecha"]
    search_fields = ["product__nombre", "usuario", "observacion"]


@admin.register(Batch)
class BatchAdmin(admin.ModelAdmin):
    list_display = [
        "product",
        "cantidad_inicial",
        "stock_actual",
        "fecha_ingreso",
        "fecha_vencimiento",
    ]
    list_filter = ["fecha_vencimiento"]
    search_fields = ["product__nombre"]
