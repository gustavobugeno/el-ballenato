from django.urls import path

from .views import (
    CategoryListView,
    DashboardStatsView,
    MovementListCreateView,
    ProductDetailView,
    ProductListCreateView,
)

urlpatterns = [
    path("products", ProductListCreateView.as_view(), name="products"),
    path("products/<uuid:pk>", ProductDetailView.as_view(), name="product-detail"),
    path("categories", CategoryListView.as_view(), name="categories"),
    path("movements", MovementListCreateView.as_view(), name="movements"),
    path("dashboard/stats", DashboardStatsView.as_view(), name="dashboard-stats"),
]
