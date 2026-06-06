from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, Resident, Household, Document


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
    list_display = ('resident', 'document_type', 'status', 'request_date', 'approved_by')
    list_filter = ('status', 'document_type')
    search_fields = ('resident__username',)