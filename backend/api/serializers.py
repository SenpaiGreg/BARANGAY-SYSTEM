from rest_framework import serializers
from .models import User, Resident, Household, HouseholdMember, Document, ResidentChangeRequest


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


class UserLoginSerializer(serializers.Serializer):
    """Serializer for login"""
    username = serializers.CharField(required=True)
    password = serializers.CharField(required=True, write_only=True)


class ResidentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Resident
        fields = '__all__'


class HouseholdSerializer(serializers.ModelSerializer):
    household_head = UserSerializer(read_only=True)
    household_head_resident = ResidentSerializer(read_only=True)
    members = ResidentSerializer(many=True, read_only=True)
    member_relationships = serializers.SerializerMethodField()

    def get_member_relationships(self, obj):
        head_id = obj.household_head_resident_id
        memberships = obj.householdmember_set.select_related('resident').all()

        return [
            {
                'resident_id': membership.resident_id,
                'resident': ResidentSerializer(membership.resident).data,
                'relationship': membership.relationship or (
                    'Head of the Family' if membership.resident_id == head_id else ''
                ),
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
            'created_at',
            'updated_at',
        ]


class DocumentSerializer(serializers.ModelSerializer):
    resident = UserSerializer(read_only=True)
    approved_by = UserSerializer(read_only=True)
    
    class Meta:
        model = Document
        fields = ['id', 'resident', 'document_type', 'status', 'request_date', 'approved_by', 'approved_date', 'completion_date']


class ResidentChangeRequestSerializer(serializers.ModelSerializer):
    resident = ResidentSerializer(read_only=True)
    requested_by = UserSerializer(read_only=True)
    processed_by = UserSerializer(read_only=True)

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
