from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("core.urls")),
    path("api/", include("organizations.urls")),
    path("api/", include("documents.urls")),
    path("api/", include("assistant.urls")),
    path("api/", include("tickets.urls")),
]
