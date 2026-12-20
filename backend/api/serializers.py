from rest_framework import serializers
from .models import User, Resident, Household, HouseholdMember, Document, ResidentChangeRequest, HouseholdChangeRequest


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'middle_name',
            'last_name',
            'birth_date',
            'profile_picture_url',
            'requires_password_change',
            'role',
            'is_active',
            'last_login',
            'date_joined',
        ]
        read_only_fields = ['id']


class UserPublicSummarySerializer(serializers.ModelSerializer):
    """Minimal user representation for nested references (strips email, birth_date, login timestamps)."""
    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'first_name',
            'last_name',
            'role',
            'profile_picture_url',
        ]
        read_only_fields = fields


class UserLoginSerializer(serializers.Serializer):
    """Serializer for login"""
    username = serializers.CharField(required=True)
    password = serializers.CharField(required=True, write_only=True)


RESIDENT_ACTIVE_FIELDS = [
    'id',
    'resident_no',
    'first_name',
    'last_name',
    'middle_name',
    'suffix',
    'birth_date',
    'gender',
    'civil_status',
    'address',
    'employment_status',
    'contact_no',
    'email_address',
    'place_of_birth',
    'height',
    'weight',
    'religion',
    'educational_attainment',
    'house_block_lot_no',
    'street_purok_sitio_subd',
    'barangay',
    'city_municipality',
    'province',
    'life_status',
    'sector',
    'is_indigent',
    'created_at',
    'updated_at',
]


class ResidentSerializer(serializers.ModelSerializer):
    """Active resident serializer — excludes internal archive FKs and unused provincial columns."""
    class Meta:
        model = Resident
        fields = RESIDENT_ACTIVE_FIELDS
        read_only_fields = ['id', 'resident_no', 'created_at', 'updated_at']

    def validate(self, data):
        first_name = data.get('first_name')
        last_name = data.get('last_name')
        birth_date = data.get('birth_date')

        # Check for duplicates on creation or update
        if first_name and last_name and birth_date:
            qs = Resident.objects.filter(
                first_name__iexact=first_name,
                last_name__iexact=last_name,
                birth_date=birth_date,
                is_archived=False
            )
            
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
                
            if qs.exists():
                raise serializers.ValidationError(
                    "A resident with the exact same First Name, Last Name, and Date of Birth already exists."
                )
                
        return data


class ArchivedResidentSerializer(ResidentSerializer):
    """Full resident representation reserved strictly for Super Admin Archive View."""
    class Meta(ResidentSerializer.Meta):
        fields = RESIDENT_ACTIVE_FIELDS + [
            'provincial_house_block_lot_no',
            'provincial_street_purok_sitio_subd',
            'provincial_barangay',
            'provincial_city_municipality',
            'provincial_province',
            'is_archived',
            'archive_reason',
            'archived_at',
        ]


class HouseholdMemberSummarySerializer(serializers.ModelSerializer):
    """Compact member summary for household lists (strips contact, email, height/weight, religion, birthplace)."""
    class Meta:
        model = Resident
        fields = [
            'id',
            'resident_no',
            'first_name',
            'middle_name',
            'last_name',
            'suffix',
            'birth_date',
            'gender',
            'civil_status',
            'sector',
            'employment_status',
            'is_indigent',
            'is_archived',
        ]
        read_only_fields = fields


class HouseholdSerializer(serializers.ModelSerializer):
    household_head = UserPublicSummarySerializer(read_only=True)
    household_head_resident = HouseholdMemberSummarySerializer(read_only=True)
    members = HouseholdMemberSummarySerializer(many=True, read_only=True)
    member_relationships = serializers.SerializerMethodField()

    def get_member_relationships(self, obj):
        head_id = obj.household_head_resident_id
        memberships = obj.householdmember_set.select_related('resident').all()

        return [
            {
                'resident_id': membership.resident_id,
                'resident': HouseholdMemberSummarySerializer(membership.resident).data,
                'relationship': membership.relationship or (
                    'Head of the Family' if membership.resident_id == head_id else ''
                ),
                'family_head_id': membership.family_head_id,
            }
            for membership in memberships
        ]
    
    class Meta:
        model = Household
        fields = [
            'id',
            'household_no',
            'household_head',
            'household_head_resident',
            'house_block_lot_no',
            'street_purok_sitio_subd',
            'barangay',
            'city_municipality',
            'purok',
            'address',
            'tenure_type',
            'members',
            'member_relationships',
            'status',
            'is_archived',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'household_no', 'is_archived', 'created_at', 'updated_at']


class ArchivedHouseholdSerializer(HouseholdSerializer):
    """Household serializer reserved for Super Admin Archive View."""
    class Meta(HouseholdSerializer.Meta):
        fields = HouseholdSerializer.Meta.fields + [
            'archive_reason',
            'archived_at',
        ]


class DocumentSerializer(serializers.ModelSerializer):
    resident = HouseholdMemberSummarySerializer(read_only=True)
    issued_by = UserPublicSummarySerializer(read_only=True)
    approved_by = UserPublicSummarySerializer(read_only=True)
    revoked_by = UserPublicSummarySerializer(read_only=True)
    
    class Meta:
        model = Document
        fields = [
            'id',
            'control_number',
            'resident',
            'recipient_name',
              'recipient_address',
              'recipient_civil_status',
              'recipient_age',
              'paper_size',
            'document_type',
            'purpose',
            'or_number',
            'amount_paid',
            'status',
            'request_date',
            'issued_by',
            'issued_at',
            'approved_by',
            'approved_date',
            'completion_date',
            'revoked_by',
            'revoked_at',
            'revoke_reason',
        ]
        read_only_fields = [
            'id',
            'control_number',
            'request_date',
            'issued_by',
            'issued_at',
            'approved_by',
            'approved_date',
            'completion_date',
            'revoked_by',
            'revoked_at',
        ]


class ResidentChangeRequestSerializer(serializers.ModelSerializer):
    resident = ResidentSerializer(read_only=True)
    requested_by = UserPublicSummarySerializer(read_only=True)
    processed_by = UserPublicSummarySerializer(read_only=True)

    class Meta:
        model = ResidentChangeRequest
        fields = [
            'id',
            'resident',
            'requested_by',
            'action',
            'reason',
            'original_data',
            'proposed_data',
            'resulting_data',
            'status',
            'decision_reason',
            'processed_by',
            'processed_at',
            'created_at',
            'updated_at',
        ]


class HouseholdChangeRequestSerializer(serializers.ModelSerializer):
    household = HouseholdSerializer(read_only=True)
    requested_by = UserPublicSummarySerializer(read_only=True)
    processed_by = UserPublicSummarySerializer(read_only=True)

    class Meta:
        model = HouseholdChangeRequest
        fields = [
            'id',
            'household',
            'requested_by',
            'action',
            'reason',
            'original_data',
            'proposed_data',
            'resulting_data',
            'status',
            'decision_reason',
            'processed_by',
            'processed_at',
            'created_at',
            'updated_at',
        ]
