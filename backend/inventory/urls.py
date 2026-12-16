from django.urls import path

from .auth_views import CsrfTokenView, CurrentUserView, LoginView, LogoutView
from .views import (
    DashboardStatsView,
    MovementDetailView,
    MovementListCreateView,
    ProductDetailView,
    ProductListCreateView,
)

urlpatterns = [
    path("auth/csrf", CsrfTokenView.as_view(), name="auth-csrf"),
    path("auth/login", LoginView.as_view(), name="auth-login"),
    path("auth/session", CurrentUserView.as_view(), name="auth-session"),
    path("auth/logout", LogoutView.as_view(), name="auth-logout"),
    path("products", ProductListCreateView.as_view(), name="products"),
    path("products/<uuid:pk>", ProductDetailView.as_view(), name="product-detail"),
    path("movements", MovementListCreateView.as_view(), name="movements"),
    path("movements/<uuid:pk>", MovementDetailView.as_view(), name="movement-detail"),
    path("dashboard/stats", DashboardStatsView.as_view(), name="dashboard-stats"),
]
