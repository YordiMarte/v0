from django.contrib import admin

from tickets.models import Ticket


@admin.register(Ticket)
class TicketAdmin(admin.ModelAdmin):
    list_display = ("title", "organization", "priority", "created_by", "created_at")
    list_filter = ("priority",)
    search_fields = ("title", "organization__name")
