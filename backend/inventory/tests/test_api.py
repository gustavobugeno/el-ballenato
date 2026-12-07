from datetime import date
from decimal import Decimal

from rest_framework.test import APITestCase

from inventory.models import Batch, Movement, MovementAllocation, Product


class InventoryApiTests(APITestCase):
    def setUp(self):
        self.product = Product.objects.create(
            nombre="Merluza",
            unidad_medida="Kilogramos (Kg)",
            stock_actual=Decimal("5.000"),
            stock_minimo=Decimal("2.000"),
        )
        self.batch = Batch.objects.create(
            product=self.product,
            cantidad_inicial=Decimal("5.000"),
            stock_actual=Decimal("5.000"),
            fecha_ingreso=date(2026, 12, 1),
            fecha_vencimiento=date(2026, 12, 15),
        )

    def test_product_list_omits_category_and_includes_camel_case_fields(self):
        response = self.client.get("/api/products")

        self.assertEqual(response.status_code, 200)
        self.assertNotIn("category", response.data[0])
        self.assertNotIn("categoryId", response.data[0])
        self.assertEqual(response.data[0]["unidadMedida"], "Kilogramos (Kg)")

    def test_product_can_be_created_without_category(self):
        response = self.client.post(
            "/api/products",
            {
                "nombre": "Camarón",
                "unidadMedida": "Kilogramos (Kg)",
                "stockMinimo": "1.000",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertNotIn("category", response.data)
        self.assertNotIn("categoryId", response.data)

    def test_movement_updates_stock_and_returns_nested_product(self):
        response = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "IN",
                "cantidad": "3.000",
                "fecha": "2026-12-07T10:30:00-03:00",
                "fechaVencimiento": "2026-12-15",
                "usuario": "Rosa",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("8.000"))
        self.assertEqual(response.data["product"]["nombre"], "Merluza")
        self.assertEqual(response.data["fechaVencimiento"], "2026-12-15")
        self.assertEqual(response.data["lotes"][0]["fechaVencimiento"], "2026-12-15")
        self.assertEqual(Batch.objects.filter(product=self.product).count(), 2)
        self.assertEqual(Movement.objects.count(), 1)

    def test_outflow_consumes_batches_by_earliest_expiration(self):
        earliest_batch = Batch.objects.create(
            product=self.product,
            cantidad_inicial=Decimal("2.000"),
            stock_actual=Decimal("2.000"),
            fecha_ingreso=date(2026, 12, 2),
            fecha_vencimiento=date(2026, 12, 8),
        )
        self.product.stock_actual += Decimal("2.000")
        self.product.save(update_fields=["stock_actual"])

        response = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "OUT",
                "cantidad": "3.000",
                "usuario": "Rosa",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.product.refresh_from_db()
        earliest_batch.refresh_from_db()
        self.batch.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("4.000"))
        self.assertEqual(earliest_batch.stock_actual, Decimal("0.000"))
        self.assertEqual(self.batch.stock_actual, Decimal("4.000"))
        allocations = MovementAllocation.objects.filter(
            movement_id=response.data["id"]
        ).order_by("batch__fecha_vencimiento")
        self.assertEqual(
            list(allocations.values_list("cantidad", flat=True)),
            [Decimal("2.000"), Decimal("1.000")],
        )

    def test_stock_adjustment_is_audited_and_updates_batches(self):
        response = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "ADJUST",
                "cantidad": "-2.000",
                "observacion": "Merma",
                "usuario": "Rosa",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.product.refresh_from_db()
        self.batch.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("3.000"))
        self.assertEqual(self.batch.stock_actual, Decimal("3.000"))
        self.assertEqual(response.data["type"], "ADJUST")
        self.assertEqual(response.data["cantidad"], "-2.000")

    def test_positive_stock_adjustment_creates_a_batch(self):
        response = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "ADJUST",
                "cantidad": "2.000",
                "fechaVencimiento": "2026-12-20",
                "usuario": "Rosa",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("7.000"))
        self.assertEqual(
            Batch.objects.filter(product=self.product).order_by("-created_at").first().fecha_vencimiento,
            date(2026, 12, 20),
        )

    def test_zero_adjustment_is_rejected(self):
        response = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "ADJUST",
                "cantidad": "0",
                "usuario": "Rosa",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Movement.objects.count(), 0)

    def test_stock_cannot_be_changed_directly_on_product(self):
        response = self.client.patch(
            f"/api/products/{self.product.id}",
            {"stockActual": "99.000"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("5.000"))

    def test_movement_rejects_outflow_above_available_stock(self):
        response = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "OUT",
                "cantidad": "6.000",
                "usuario": "Rosa",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("5.000"))
        self.assertEqual(Movement.objects.count(), 0)

    def test_dashboard_returns_summary_and_chart_data(self):
        response = self.client.get("/api/dashboard/stats")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["totals"]["products"], 1)
        self.assertEqual(
            set(response.data["charts"]),
            {"stockAvailable", "criticalProducts"},
        )

    def test_product_with_movements_cannot_be_deleted(self):
        Movement.objects.create(
            product=self.product,
            type=Movement.Type.IN,
            cantidad=Decimal("1.000"),
            usuario="Rosa",
        )

        response = self.client.delete(f"/api/products/{self.product.id}")

        self.assertEqual(response.status_code, 409)
