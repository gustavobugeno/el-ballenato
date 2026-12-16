from datetime import date, datetime
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework.test import APITestCase

from inventory.models import (
    Batch,
    Movement,
    MovementAllocation,
    MovementEdit,
    MovementVoid,
    Product,
)


class InventoryApiTests(APITestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_superuser(
            username="rosa",
            email="rosa@example.com",
            password="secure-test-password",
        )
        self.client.force_authenticate(user=self.owner)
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

    def test_movement_edit_requires_comment_and_records_audit(self):
        created = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "IN",
                "cantidad": "3.000",
            },
            format="json",
        )
        movement_id = created.data["id"]

        missing_comment = self.client.patch(
            f"/api/movements/{movement_id}",
            {"cantidad": "4.000"},
            format="json",
        )
        self.assertEqual(missing_comment.status_code, 400)
        self.assertEqual(MovementEdit.objects.count(), 0)

        response = self.client.patch(
            f"/api/movements/{movement_id}",
            {"cantidad": "4.000", "comentario": "Error de tipeo"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.product.refresh_from_db()
        movement = Movement.objects.get(pk=movement_id)
        allocation = MovementAllocation.objects.get(movement=movement)
        allocation.batch.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("9.000"))
        self.assertEqual(movement.cantidad, Decimal("4.000"))
        self.assertEqual(allocation.batch.stock_actual, Decimal("4.000"))
        self.assertEqual(response.data["ediciones"][0]["cantidadAnterior"], "3.000")
        self.assertEqual(response.data["ediciones"][0]["comentario"], "Error de tipeo")
        self.assertEqual(response.data["ediciones"][0]["usuario"], "rosa")

    def test_reducing_outflow_restores_stock_to_its_allocated_batch(self):
        created = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "OUT",
                "cantidad": "2.000",
            },
            format="json",
        )

        response = self.client.patch(
            f"/api/movements/{created.data['id']}",
            {"cantidad": "1.000", "comentario": "Cantidad informada incorrectamente"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.product.refresh_from_db()
        self.batch.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("4.000"))
        self.assertEqual(self.batch.stock_actual, Decimal("4.000"))
        self.assertEqual(
            MovementAllocation.objects.get(movement_id=created.data["id"]).cantidad,
            Decimal("1.000"),
        )

    def test_inflow_cannot_be_reduced_below_stock_already_used(self):
        created_inflow = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "IN",
                "cantidad": "2.000",
            },
            format="json",
        )
        self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "OUT",
                "cantidad": "7.000",
            },
            format="json",
        )

        response = self.client.patch(
            f"/api/movements/{created_inflow.data['id']}",
            {"cantidad": "1.000", "comentario": "Corregir cantidad"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            Movement.objects.get(pk=created_inflow.data["id"]).cantidad,
            Decimal("2.000"),
        )
        self.assertEqual(MovementEdit.objects.count(), 0)

    def test_movement_void_requires_reason_and_reverses_inflow(self):
        created = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "IN",
                "cantidad": "3.000",
            },
            format="json",
        )
        movement_id = created.data["id"]

        missing_reason = self.client.delete(
            f"/api/movements/{movement_id}",
            {},
            format="json",
        )
        self.assertEqual(missing_reason.status_code, 400)
        self.assertEqual(MovementVoid.objects.count(), 0)

        response = self.client.delete(
            f"/api/movements/{movement_id}",
            {"comentario": "Movimiento duplicado"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.product.refresh_from_db()
        movement = Movement.objects.get(pk=movement_id)
        allocation = MovementAllocation.objects.get(movement=movement)
        allocation.batch.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("5.000"))
        self.assertEqual(allocation.batch.stock_actual, Decimal("0.000"))
        self.assertEqual(allocation.batch.cantidad_inicial, Decimal("0.000"))
        self.assertEqual(Movement.objects.count(), 1)
        self.assertEqual(response.data["anulacion"]["comentario"], "Movimiento duplicado")
        self.assertEqual(response.data["anulacion"]["usuario"], "rosa")

        edit_response = self.client.patch(
            f"/api/movements/{movement_id}",
            {"cantidad": "4.000", "comentario": "Editar anulada"},
            format="json",
        )
        self.assertEqual(edit_response.status_code, 400)
        self.assertEqual(MovementVoid.objects.count(), 1)

    def test_voiding_outflow_restores_stock_to_allocated_batch(self):
        created = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "OUT",
                "cantidad": "2.000",
            },
            format="json",
        )

        response = self.client.delete(
            f"/api/movements/{created.data['id']}",
            {"comentario": "Salida ingresada por error"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.product.refresh_from_db()
        self.batch.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("5.000"))
        self.assertEqual(self.batch.stock_actual, Decimal("5.000"))
        self.assertEqual(response.data["anulacion"]["comentario"], "Salida ingresada por error")

    def test_inflow_cannot_be_voided_after_its_batch_stock_was_consumed(self):
        created = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "IN",
                "cantidad": "2.000",
            },
            format="json",
        )
        self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "OUT",
                "cantidad": "6.000",
            },
            format="json",
        )

        response = self.client.delete(
            f"/api/movements/{created.data['id']}",
            {"comentario": "Cancelar la entrada"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("1.000"))
        self.assertEqual(MovementVoid.objects.count(), 0)

    def test_movement_cannot_be_voided_twice(self):
        created = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "IN",
                "cantidad": "1.000",
            },
            format="json",
        )
        url = f"/api/movements/{created.data['id']}"
        payload = {"comentario": "Registro incorrecto"}

        first_response = self.client.delete(url, payload, format="json")
        second_response = self.client.delete(url, payload, format="json")

        self.assertEqual(first_response.status_code, 200)
        self.assertEqual(second_response.status_code, 400)
        self.assertEqual(MovementVoid.objects.count(), 1)

    def test_legacy_inflow_without_batch_allocations_can_be_voided_safely(self):
        movement = Movement.objects.create(
            product=self.product,
            type=Movement.Type.IN,
            cantidad=Decimal("2.000"),
            usuario="Rosa",
        )

        response = self.client.delete(
            f"/api/movements/{movement.id}",
            {"comentario": "Anular movimiento antiguo"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.product.refresh_from_db()
        self.batch.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("3.000"))
        self.assertEqual(self.batch.stock_actual, Decimal("3.000"))

    def test_legacy_outflow_without_batch_allocations_creates_restoration_batch(self):
        movement = Movement.objects.create(
            product=self.product,
            type=Movement.Type.OUT,
            cantidad=Decimal("2.000"),
            usuario="Rosa",
        )

        response = self.client.delete(
            f"/api/movements/{movement.id}",
            {"comentario": "Anular salida antigua"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_actual, Decimal("7.000"))
        self.assertEqual(
            Batch.objects.filter(product=self.product).order_by("-created_at").first().stock_actual,
            Decimal("2.000"),
        )

    def test_dashboard_returns_summary_and_chart_data(self):
        response = self.client.get("/api/dashboard/stats")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["totals"]["products"], 1)
        self.assertEqual(
            set(response.data["charts"]),
            {"stockAvailable", "criticalProducts"},
        )

    def test_movement_list_filters_by_date_and_paginates(self):
        for day in (1, 2, 3):
            Movement.objects.create(
                product=self.product,
                type=Movement.Type.IN,
                cantidad=Decimal("1.000"),
                fecha=timezone.make_aware(datetime(2026, 12, day, 12)),
                usuario="Rosa",
            )

        response = self.client.get(
            "/api/movements",
            {
                "fechaDesde": "2026-12-02",
                "fechaHasta": "2026-12-03",
                "limit": 1,
                "offset": 1,
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(
            response.data[0]["fecha"],
            "2026-12-02T12:00:00-03:00",
        )

    def test_movement_list_rejects_invalid_date_range_and_offset(self):
        invalid_range = self.client.get(
            "/api/movements",
            {"fechaDesde": "2026-12-03", "fechaHasta": "2026-12-02"},
        )
        invalid_offset = self.client.get("/api/movements", {"offset": "-1"})

        self.assertEqual(invalid_range.status_code, 400)
        self.assertEqual(invalid_offset.status_code, 400)

    def test_movement_responsible_comes_from_authenticated_user(self):
        response = self.client.post(
            "/api/movements",
            {
                "productId": str(self.product.id),
                "type": "IN",
                "cantidad": "1.000",
                "usuario": "Otro usuario",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["usuario"], "rosa")

    def test_product_with_movements_cannot_be_deleted(self):
        Movement.objects.create(
            product=self.product,
            type=Movement.Type.IN,
            cantidad=Decimal("1.000"),
            usuario="Rosa",
        )

        response = self.client.delete(f"/api/products/{self.product.id}")

        self.assertEqual(response.status_code, 409)


class AuthenticationApiTests(APITestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_superuser(
            username="rosa",
            email="rosa@example.com",
            password="secure-test-password",
        )

    def test_inventory_is_not_available_without_a_session(self):
        response = self.client.get("/api/products")

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_anonymous_user_cannot_create_products(self):
        response = self.client.post(
            "/api/products",
            {
                "nombre": "Producto no autorizado",
                "unidadMedida": "Kilogramos (Kg)",
                "stockMinimo": "1.000",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(Product.objects.count(), 0)

    @override_settings(CSRF_COOKIE_SECURE=False, SESSION_COOKIE_SECURE=False)
    def test_owner_can_log_in_with_csrf_protection(self):
        client = APIClient(enforce_csrf_checks=True)
        csrf_token = client.get("/api/auth/csrf").data["csrfToken"]

        denied = client.post(
            "/api/auth/login",
            {"username": "rosa", "password": "secure-test-password"},
            format="json",
        )
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

        response = client.post(
            "/api/auth/login",
            {"username": "rosa", "password": "secure-test-password"},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["username"], "rosa")

        inventory_response = client.get("/api/products")
        self.assertEqual(inventory_response.status_code, status.HTTP_200_OK)

        logout_response = client.post(
            "/api/auth/logout",
            HTTP_X_CSRFTOKEN=response.data["csrfToken"],
        )
        self.assertEqual(logout_response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(
            client.get("/api/products").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_valid_non_owner_account_cannot_log_in(self):
        get_user_model().objects.create_user(
            username="employee",
            password="employee-test-password",
        )
        response = self.client.post(
            "/api/auth/login",
            {"username": "employee", "password": "employee-test-password"},
            format="json",
            HTTP_X_CSRFTOKEN="csrf-token-not-required-by-default-test-client",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
