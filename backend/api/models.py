from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.exceptions import PermissionDenied
from django.utils import timezone

class User(AbstractUser):
    """Extended User model with role-based access"""
    ROLE_CHOICES = [
        ('super_admin', 'Super Admin'),
        ('admin', 'Admin'),
    ]
    
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='admin')
    middle_name = models.CharField(max_length=100, blank=True, null=True)
    birth_date = models.DateField(blank=True, null=True)
    profile_picture_url = models.TextField(blank=True, null=True)
    requires_password_change = models.BooleanField(default=False)
    
    class Meta:
        ordering = ['-date_joined']
        db_table = 'user'
    
    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"
    
    def get_role_display(self):
        return dict(self.ROLE_CHOICES).get(self.role, 'Admin')


class Resident(models.Model):
    """Resident profile model"""
    resident_no = models.CharField(max_length=20, unique=True, blank=True, null=True)
    first_name = models.CharField(max_length=100, default='')
    last_name = models.CharField(max_length=100, default='')
    middle_name = models.CharField(max_length=100, blank=True, null=True)
    suffix = models.CharField(max_length=100, blank=True, null=True)
    birth_date = models.DateField(null=True, blank=True)
    gender = models.CharField(max_length=10, choices=[('Male', 'Male'), ('Female', 'Female')], blank=True)
    civil_status = models.CharField(
        max_length=20,
        choices=[
            ('Single', 'Single'),
            ('Married', 'Married'),
            ('Widow/er', 'Widow/er'),
            ('Separated', 'Separated'),
            ('Widowed', 'Widowed'),
            ('Divorced', 'Divorced'),
        ],
        blank=True
    )
    address = models.TextField(blank=True, null=True)
    employment_status = models.CharField(max_length=100, blank=True, null=True)
    contact_no = models.CharField(max_length=20, blank=True, null=True)
    email_address = models.EmailField(blank=True, null=True)
    place_of_birth = models.CharField(max_length=150, blank=True, null=True)
    height = models.CharField(max_length=20, blank=True, null=True)
    weight = models.CharField(max_length=20, blank=True, null=True)
    religion = models.CharField(max_length=100, blank=True, null=True)
    educational_attainment = models.JSONField(blank=True, null=True)
    house_block_lot_no = models.CharField(max_length=120, blank=True, null=True)
    street_purok_sitio_subd = models.CharField(max_length=180, blank=True, null=True)
    barangay = models.CharField(max_length=120, blank=True, null=True)
    city_municipality = models.CharField(max_length=120, blank=True, null=True)
    province = models.CharField(max_length=120, blank=True, null=True)
    provincial_house_block_lot_no = models.CharField(max_length=120, blank=True, null=True)
    provincial_street_purok_sitio_subd = models.CharField(max_length=180, blank=True, null=True)
    provincial_barangay = models.CharField(max_length=120, blank=True, null=True)
    provincial_city_municipality = models.CharField(max_length=120, blank=True, null=True)
    provincial_province = models.CharField(max_length=120, blank=True, null=True)
    
    life_status = models.CharField(
        max_length=20,
        choices=[('Alive', 'Alive'), ('Deceased', 'Deceased')],
        default='Alive'
    )
    sector = models.CharField(
        max_length=50,
        choices=[
            ('Senior Citizen', 'Senior Citizen'), 
            ('Single Parent', 'Single Parent'), 
            ('PWD', 'PWD'), 
            ('Housewife', 'Housewife'),
            ('N/A', 'N/A')
        ],
        default='N/A'
    )
    is_indigent = models.BooleanField(default=False)
    is_archived = models.BooleanField(default=False)
    archive_reason = models.TextField(blank=True, null=True)
    archived_at = models.DateTimeField(blank=True, null=True)
    archived_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='archived_residents'
    )
    archive_approved_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_archived_residents'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'resident'
    
    def __str__(self):
        return f"{self.first_name} {self.last_name}"
        
    def save(self, *args, **kwargs):
        if not self.resident_no:
            last_resident = Resident.objects.order_by('id').last()
            if last_resident:
                self.resident_no = f"{(last_resident.id + 1):04d}"
            else:
                self.resident_no = "0001"
        super().save(*args, **kwargs)


class ResidentSectorId(models.Model):
    """Issued PWD or Solo Parent ID details, kept separate from resident demographics."""
    KIND_CHOICES = [('PWD', 'PWD'), ('Single Parent', 'Solo Parent')]

    resident = models.ForeignKey(Resident, on_delete=models.CASCADE, related_name='sector_ids')
    kind = models.CharField(max_length=30, choices=KIND_CHOICES)
    issued_on = models.DateField()
    expires_on = models.DateField(null=True, blank=True)
    lifetime = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'resident_sector_id'
        constraints = [models.UniqueConstraint(fields=['resident', 'kind'], name='unique_resident_sector_id')]


class Household(models.Model):
    """Household model"""
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('inactive', 'Inactive'),
        ('pending', 'Pending'),
    ]

    TENURE_CHOICES = [
        ('owned', 'Owned'),
        ('rent', 'Rent'),
    ]
    
    household_head = models.ForeignKey(User, on_delete=models.CASCADE, related_name='households')
    household_no = models.CharField(max_length=20, unique=True, blank=True, null=True)
    household_head_resident = models.ForeignKey(
        Resident,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='headed_households'
    )
    house_block_lot_no = models.CharField(max_length=120, blank=True, null=True)
    street_purok_sitio_subd = models.CharField(max_length=180, blank=True, null=True)
    barangay = models.CharField(max_length=120, blank=True, null=True)
    city_municipality = models.CharField(max_length=120, blank=True, null=True)
    purok = models.CharField(max_length=100, blank=True, null=True)
    address = models.TextField()
    tenure_type = models.CharField(max_length=20, choices=TENURE_CHOICES, default='owned')
    members = models.ManyToManyField(Resident, through='HouseholdMember', through_fields=('household', 'resident'), blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    is_archived = models.BooleanField(default=False)
    archive_reason = models.TextField(blank=True, null=True)
    archived_at = models.DateTimeField(blank=True, null=True)
    archived_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='archived_households'
    )
    archive_approved_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_archived_households'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'household'
    
    def __str__(self):
        return self.household_no or f"Household - {self.household_head}"

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.household_no and self.pk:
            self.household_no = f"HH-{self.pk:04d}"
            super().save(update_fields=['household_no'])


class HouseholdMember(models.Model):
    household = models.ForeignKey(Household, on_delete=models.CASCADE)
    resident = models.ForeignKey(Resident, on_delete=models.CASCADE)
    relationship = models.CharField(max_length=120, blank=True, null=True)
    family_head = models.ForeignKey(Resident, on_delete=models.CASCADE, null=True, blank=True, related_name='family_members')

    class Meta:
        db_table = 'api_household_members'
        unique_together = ('household', 'resident')

    def __str__(self):
        return f"{self.household} - {self.resident}"


class Document(models.Model):
    """Document model for tracking issued documents with server-authoritative integrity."""
    DOC_TYPES = [
        ('barangay_clearance', 'Barangay Clearance'),
        ('resident_certificate', 'Resident Certificate'),
        ('certificate_of_residency', 'Certificate of Residency'),
        ('certificate_of_indigency', 'Certificate of Indigency'),
        ('business_permit', 'Business Permit'),
        ('indigency', 'Indigency Certificate'),
        ('other', 'Other'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('prepared', 'Prepared for Printing'),
        ('completed', 'Completed'),
        ('revoked', 'Revoked'),
    ]
    
    control_number = models.CharField(max_length=40, unique=True, blank=True, null=True)
    resident = models.ForeignKey(Resident, on_delete=models.SET_NULL, related_name='documents', null=True, blank=True)
    recipient_name = models.CharField(max_length=200, blank=True, null=True)
    recipient_address = models.TextField(blank=True, default='')
    recipient_civil_status = models.CharField(max_length=40, blank=True, default='')
    recipient_age = models.PositiveSmallIntegerField(null=True, blank=True)
    paper_size = models.CharField(max_length=20, blank=True, default='A4')
    purpose = models.CharField(max_length=150, blank=True, null=True)
    document_type = models.CharField(max_length=50, choices=DOC_TYPES)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='completed')
    or_number = models.CharField(max_length=60, blank=True, null=True)
    amount_paid = models.CharField(max_length=40, blank=True, null=True)
    request_date = models.DateTimeField(auto_now_add=True)
    issued_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='issued_documents')
    issued_at = models.DateTimeField(default=timezone.now)
    approved_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='approved_documents')
    approved_date = models.DateTimeField(null=True, blank=True)
    completion_date = models.DateTimeField(null=True, blank=True)
    revoked_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='revoked_documents')
    revoked_at = models.DateTimeField(null=True, blank=True)
    revoke_reason = models.TextField(blank=True, null=True)
    
    class Meta:
        db_table = 'documents'

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.control_number and self.pk:
            year = (self.issued_at or timezone.now()).year
            self.control_number = f"BRGY-{year}-{self.pk:05d}"
            super().save(update_fields=['control_number'])
    
    def __str__(self):
        target = self.recipient_name or (str(self.resident) if self.resident else 'Walk-in')
        return f"{self.control_number or self.pk} - {self.get_document_type_display()} ({target})"


class ResidentChangeRequest(models.Model):
    """Approval workflow for admin-requested resident update/delete actions."""

    ACTION_CHOICES = [
        ('create', 'Create'),
        ('update', 'Update'),
        ('delete', 'Delete'),
    ]

    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('declined', 'Declined'),
        ('cancelled', 'Cancelled'),
    ]

    resident = models.ForeignKey(Resident, on_delete=models.CASCADE, related_name='change_requests', null=True, blank=True)
    requested_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='resident_change_requests')
    action = models.CharField(max_length=10, choices=ACTION_CHOICES)
    reason = models.TextField()
    original_data = models.JSONField(blank=True, null=True)
    proposed_data = models.JSONField(blank=True, null=True)
    resulting_data = models.JSONField(blank=True, null=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    decision_reason = models.TextField(blank=True, null=True)
    processed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='processed_resident_change_requests'
    )
    processed_at = models.DateTimeField(null=True, blank=True)
    request_ip = models.CharField(max_length=45, blank=True, null=True)
    processed_ip = models.CharField(max_length=45, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'resident_change_request'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.get_action_display()} request for {self.resident} ({self.status})"

class HouseholdChangeRequest(models.Model):
    """Approval workflow for admin-requested household archive/update actions."""

    ACTION_CHOICES = [
        ('update', 'Update'),
        ('archive', 'Archive'),
        ('remove_member', 'Remove Member'),
        ('create', 'Create'),
    ]

    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('declined', 'Declined'),
        ('cancelled', 'Cancelled'),
    ]

    household = models.ForeignKey(Household, on_delete=models.CASCADE, related_name='change_requests', null=True, blank=True)
    requested_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='household_change_requests')
    action = models.CharField(max_length=20, choices=ACTION_CHOICES)
    reason = models.TextField()
    original_data = models.JSONField(blank=True, null=True)
    proposed_data = models.JSONField(blank=True, null=True)
    resulting_data = models.JSONField(blank=True, null=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    decision_reason = models.TextField(blank=True, null=True)
    processed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='processed_household_change_requests'
    )
    processed_at = models.DateTimeField(null=True, blank=True)
    request_ip = models.CharField(max_length=45, blank=True, null=True)
    processed_ip = models.CharField(max_length=45, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'household_change_request'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.get_action_display()} request for {self.household} ({self.status})"

class BarangaySettings(models.Model):
    name = models.CharField(max_length=255, default="LOGO BARANGAY")
    description = models.TextField(blank=True, null=True, default="Profiling and Record Management System")
    email = models.EmailField(blank=True, null=True, default="barangaystonino@example.com")
    phone = models.CharField(max_length=50, blank=True, null=True, default="8714-80-54")
    logo_base64 = models.TextField(blank=True, null=True)
    officials = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'barangay_settings'

    def __str__(self):
        return self.name

    @classmethod
    def get_settings(cls):
        obj, created = cls.objects.get_or_create(id=1)
        return obj


class LoginAttempt(models.Model):
    """Persistent progressive brute-force login tracker keyed by username + IP."""
    username = models.CharField(max_length=150, db_index=True)
    ip_address = models.CharField(max_length=45, db_index=True)
    failed_count = models.PositiveIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'login_attempt'
        constraints = [
            models.UniqueConstraint(fields=['username', 'ip_address'], name='unique_login_attempt_user_ip')
        ]

    def __str__(self):
        return f"{self.username}@{self.ip_address} ({self.failed_count} fails)"


class ImmutableAuditLogQuerySet(models.QuerySet):
    def update(self, **kwargs):
        raise PermissionDenied("Audit trail records are immutable and cannot be modified.")

    def delete(self):
        raise PermissionDenied("Audit trail records are immutable and cannot be deleted.")


class AuditLog(models.Model):
    """Universal immutable audit log model covering all barangay system activities."""
    CATEGORY_CHOICES = [
        ('resident', 'Resident Management'),
        ('household', 'Household Management'),
        ('document', 'Document Issuance'),
        ('account', 'Account Management'),
        ('settings', 'Barangay Settings'),
        ('security', 'Security & Access'),
    ]

    objects = ImmutableAuditLogQuerySet.as_manager()

    action = models.CharField(max_length=80)
    category = models.CharField(max_length=30, choices=CATEGORY_CHOICES, default='resident')
    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='audit_logs')
    actor_name = models.CharField(max_length=150, blank=True, null=True)
    actor_role = models.CharField(max_length=50, blank=True, null=True)
    ip_address = models.CharField(max_length=45, blank=True, null=True)
    target_name = models.CharField(max_length=200, blank=True, null=True)
    target_id = models.CharField(max_length=50, blank=True, null=True)
    status = models.CharField(max_length=30, default='completed')
    reason = models.TextField(blank=True, null=True)
    decision_reason = models.TextField(blank=True, null=True)
    details = models.JSONField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'audit_log'
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if self.pk is not None:
            raise PermissionDenied("Audit trail records are immutable and cannot be modified.")
        return super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise PermissionDenied("Audit trail records are immutable and cannot be deleted.")

    def __str__(self):
        return f"[{self.category.upper()}] {self.action} by {self.actor_name or 'System'} at {self.created_at}"
