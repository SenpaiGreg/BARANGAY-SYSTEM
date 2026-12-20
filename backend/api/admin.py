from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, Resident, Household, Document, AuditLog


# ✅ Custom User Admin
@admin.register(User)
class UserAdmin(BaseUserAdmin):
    model = User

    list_display = ('username', 'email', 'role', 'is_superuser', 'is_staff', 'is_active')
    list_filter = ('role', 'is_superuser', 'is_staff', 'is_active')

    fieldsets = BaseUserAdmin.fieldsets + (
        ('Role Management', {'fields': ('role',)}),
    )

    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ('Role Management', {'fields': ('role',)}),
    )

    search_fields = ('username', 'email')
    ordering = ('-date_joined',)


# ✅ Resident Admin
@admin.register(Resident)
class ResidentAdmin(admin.ModelAdmin):
    list_display = ('resident_no', 'first_name', 'last_name', 'gender', 'life_status', 'sector')
    search_fields = ('resident_no', 'first_name', 'last_name')
    list_filter = ('gender', 'civil_status', 'life_status', 'sector')


# ✅ Household Admin
@admin.register(Household)
class HouseholdAdmin(admin.ModelAdmin):
    list_display = ('household_head', 'status', 'created_at')
    list_filter = ('status',)
    # members uses an explicit through model (HouseholdMember)


# ✅ Document Admin
@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ('control_number', 'recipient_name', 'document_type', 'status', 'issued_by', 'issued_at')
    list_filter = ('status', 'document_type')
    search_fields = ('control_number', 'recipient_name', 'resident__first_name', 'resident__last_name')


# ✅ Immutable AuditLog Admin (Read-Only)
@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ('action', 'category', 'actor_name', 'actor_role', 'target_name', 'status', 'ip_address', 'created_at')
    list_filter = ('category', 'status')
    search_fields = ('action', 'actor_name', 'target_name', 'target_id', 'reason')
    readonly_fields = (
        'action', 'category', 'actor', 'actor_name', 'actor_role', 'ip_address',
        'target_name', 'target_id', 'status', 'reason', 'decision_reason', 'details', 'created_at',
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
