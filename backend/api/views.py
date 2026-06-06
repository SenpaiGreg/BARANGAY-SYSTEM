from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from django.contrib.auth import authenticate
from django.utils import timezone
from .models import User, Resident, Household, HouseholdMember, ResidentChangeRequest
from .serializers import (
    UserLoginSerializer,
    UserSerializer,
    ResidentSerializer,
    HouseholdSerializer,
    ResidentChangeRequestSerializer,
)


def get_current_user_from_request(request):
    """Resolve current user from Django auth or X-User-ID header fallback."""
    if request.user and request.user.is_authenticated:
        return request.user

    header_user_id = request.headers.get('X-User-ID')
    if not header_user_id:
        return None

    try:
        return User.objects.get(pk=int(header_user_id))
    except (ValueError, User.DoesNotExist):
        return None


def serialize_resident_snapshot(resident):
    if not resident:
        return None

    return {
        'id': resident.id,
        'resident_no': resident.resident_no,
        'first_name': resident.first_name,
        'last_name': resident.last_name,
        'middle_name': resident.middle_name,
        'suffix': resident.suffix,
        'birth_date': resident.birth_date.isoformat() if resident.birth_date else None,
        'gender': resident.gender,
        'civil_status': resident.civil_status,
        'address': resident.address,
        'house_block_lot_no': resident.house_block_lot_no,
        'street_purok_sitio_subd': resident.street_purok_sitio_subd,
        'barangay': resident.barangay,
        'city_municipality': resident.city_municipality,
        'employment_status': resident.employment_status,
        'contact_no': resident.contact_no,
        'email_address': resident.email_address,
        'place_of_birth': resident.place_of_birth,
        'height': resident.height,
        'weight': resident.weight,
        'religion': resident.religion,
        'educational_attainment': resident.educational_attainment,
        'life_status': resident.life_status,
        'sector': resident.sector,
        'province': resident.province,
        'provincial_house_block_lot_no': resident.provincial_house_block_lot_no,
        'provincial_street_purok_sitio_subd': resident.provincial_street_purok_sitio_subd,
        'provincial_barangay': resident.provincial_barangay,
        'provincial_city_municipality': resident.provincial_city_municipality,
        'provincial_province': resident.provincial_province,
        'updated_at': resident.updated_at.isoformat() if resident.updated_at else None,
    }


def build_compound_address(house_block_lot_no, street_purok_sitio_subd, barangay, city_municipality):
    parts = [
        (house_block_lot_no or '').strip(),
        (street_purok_sitio_subd or '').strip(),
        (barangay or '').strip(),
        (city_municipality or '').strip(),
    ]
    clean_parts = [part for part in parts if part]
    return ", ".join(clean_parts)


def normalize_member_relationships(member_relationships):
    normalized = {}

    if isinstance(member_relationships, dict):
        items = member_relationships.items()
    elif isinstance(member_relationships, list):
        items = []
        for item in member_relationships:
            if isinstance(item, dict):
                resident_id = item.get('resident_id') or item.get('id')
                relationship = (item.get('relationship') or '').strip()
                if resident_id is not None:
                    items.append((resident_id, relationship))
    else:
        items = []

    for resident_id, relationship in items:
        try:
            normalized[int(resident_id)] = (relationship or '').strip()
        except (TypeError, ValueError):
            continue

    return normalized


def sync_household_members(household, member_ids, member_relationships=None):
    existing_relationships = {
        membership.resident_id: membership.relationship or ''
        for membership in HouseholdMember.objects.filter(household=household)
    }
    relationship_map = existing_relationships.copy()
    relationship_map.update(normalize_member_relationships(member_relationships))

    parsed_member_ids = []
    for item in member_ids or []:
        try:
            resident_id = int(item)
        except (TypeError, ValueError):
            continue
        if resident_id not in parsed_member_ids:
            parsed_member_ids.append(resident_id)

    if household.household_head_resident_id and household.household_head_resident_id not in parsed_member_ids:
        parsed_member_ids.append(household.household_head_resident_id)

    HouseholdMember.objects.filter(household=household).delete()
    HouseholdMember.objects.bulk_create(
        [
            HouseholdMember(
                household=household,
                resident_id=resident_id,
                relationship=(
                    'Head of the Family'
                    if resident_id == household.household_head_resident_id
                    else relationship_map.get(resident_id, '').strip()
                ),
            )
            for resident_id in parsed_member_ids
        ]
    )


class HealthCheckView(APIView):
    """Health check endpoint - confirms backend is running"""
    permission_classes = [AllowAny]
    
    def get(self, request):
        return Response({
            'success': True,
            'message': 'Barangay System Backend is running',
            'status': 'healthy'
        }, status=status.HTTP_200_OK)


class StatsSummaryView(APIView):
    """Dashboard summary counts for residents and households."""
    permission_classes = [AllowAny]

    def get(self, request):
        pending_requests = ResidentChangeRequest.objects.filter(status='pending').count()
        return Response({
            'success': True,
            'stats': {
                'residents': Resident.objects.count(),
                'households': Household.objects.count(),
                'pending_requests': pending_requests,
            }
        }, status=status.HTTP_200_OK)


class LoginView(APIView):
    """User login API endpoint"""
    permission_classes = [AllowAny]
    
    def post(self, request):
        serializer = UserLoginSerializer(data=request.data)
        
        if serializer.is_valid():
            username = serializer.validated_data.get('username')
            password = serializer.validated_data.get('password')
            
            # Authenticate user
            user = authenticate(username=username, password=password)
            
            if user is not None:
                if user.is_active:
                    user_data = {
                        'id': user.id,
                        'username': user.username,
                        'email': user.email,
                        'first_name': user.first_name,
                        'middle_name': user.middle_name,
                        'last_name': user.last_name,
                        'birth_date': user.birth_date.isoformat() if user.birth_date else None,
                        'profile_picture_url': user.profile_picture_url,
                        'requires_password_change': user.requires_password_change,
                        'role': user.role,
                    }
                    return Response({
                        'success': True,
                        'message': f'Welcome {user.username}!',
                        'user': user_data
                    }, status=status.HTTP_200_OK)
                else:
                    return Response({
                        'success': False,
                        'message': 'Account is inactive'
                    }, status=status.HTTP_401_UNAUTHORIZED)
            else:
                return Response({
                    'success': False,
                    'message': 'Invalid username/password'
                }, status=status.HTTP_401_UNAUTHORIZED)
        
        return Response({
            'success': False,
            'message': 'Invalid data',
            'errors': serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)


class UserDetailView(APIView):
    """Get user details - requires authentication"""
    
    def get(self, request):
        current_user = get_current_user_from_request(request)
        if current_user:
            serializer = UserSerializer(current_user)
            return Response({
                'success': True,
                'user': serializer.data
            }, status=status.HTTP_200_OK)
        else:
            return Response({
                'success': False,
                'message': 'Unauthorized'
            }, status=status.HTTP_401_UNAUTHORIZED)


class UserCreateView(APIView):
    """Create new user"""
    permission_classes = [AllowAny]
    
    def post(self, request):
        data = request.data
        
        # Check if user already exists
        if User.objects.filter(username=data.get('username')).exists():
            return Response({
                'success': False,
                'message': 'Username already exists'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Create new user
        try:
            role = data.get('role', 'admin')
            default_password = 'superadmin123' if role == 'super_admin' else 'admin123'

            user = User.objects.create_user(
                username=data.get('username'),
                email=data.get('email', ''),
                password=default_password,
                first_name=data.get('first_name', ''),
                last_name=data.get('last_name', ''),
                role=role
            )
            user.requires_password_change = True
            user.save()
            
            user_data = {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'role': user.role,
                'requires_password_change': user.requires_password_change,
            }
            
            return Response({
                'success': True,
                'message': f"User created successfully. Default password is '{default_password}'",
                'default_password': default_password,
                'user': user_data
            }, status=status.HTTP_201_CREATED)
        
        except Exception as e:
            return Response({
                'success': False,
                'message': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)


class AdminAccountsView(APIView):
    """Get all admin and super admin accounts"""
    permission_classes = [AllowAny]
    
    def get(self, request):
        try:
            # Fetch only admin and super_admin accounts
            admin_users = User.objects.filter(
                role__in=['admin', 'super_admin']
            ).order_by('-date_joined')
            
            accounts = []
            for user in admin_users:
                accounts.append({
                    'id': user.id,
                    'username': user.username,
                    'email': user.email,
                    'first_name': user.first_name,
                    'middle_name': user.middle_name,
                    'last_name': user.last_name,
                    'birth_date': user.birth_date.isoformat() if user.birth_date else None,
                    'profile_picture_url': user.profile_picture_url,
                    'role': user.role,
                    'is_active': user.is_active,
                    'last_login': user.last_login.isoformat() if user.last_login else None,
                    'date_joined': user.date_joined.isoformat(),
                })
            
            return Response({
                'success': True,
                'accounts': accounts,
                'total': len(accounts)
            }, status=status.HTTP_200_OK)
        
        except Exception as e:
            return Response({
                'success': False,
                'message': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)


class UserUpdateView(APIView):
    """Update user account details"""
    permission_classes = [AllowAny]

    def put(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({
                'success': False,
                'message': 'User not found'
            }, status=status.HTTP_404_NOT_FOUND)

        data = request.data

        # Check if username is being changed and already exists
        new_username = data.get('username', user.username)
        if new_username != user.username and User.objects.filter(username=new_username).exists():
            return Response({
                'success': False,
                'message': 'Username already exists'
            }, status=status.HTTP_400_BAD_REQUEST)

        user.first_name = data.get('first_name', user.first_name)
        user.last_name = data.get('last_name', user.last_name)
        user.email = data.get('email', user.email)
        user.username = new_username
        user.role = data.get('role', user.role)
        user.save()

        return Response({
            'success': True,
            'message': 'Account updated successfully',
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'role': user.role,
                'is_active': user.is_active,
            }
        }, status=status.HTTP_200_OK)


class UserDeactivateView(APIView):
    """Deactivate or activate a user account (toggle)"""
    permission_classes = [AllowAny]

    def post(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({
                'success': False,
                'message': 'User not found'
            }, status=status.HTTP_404_NOT_FOUND)

        # Toggle active status
        user.is_active = not user.is_active
        user.save()

        action = 'activated' if user.is_active else 'deactivated'
        return Response({
            'success': True,
            'message': f'Account {action} successfully',
            'is_active': user.is_active
        }, status=status.HTTP_200_OK)


class UserResetPasswordView(APIView):
    """Reset a user's password"""
    permission_classes = [AllowAny]

    def post(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({
                'success': False,
                'message': 'User not found'
            }, status=status.HTTP_404_NOT_FOUND)

        new_password = request.data.get('new_password')
        if not new_password:
            return Response({
                'success': False,
                'message': 'New password is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        if len(new_password) < 6:
            return Response({
                'success': False,
                'message': 'Password must be at least 6 characters'
            }, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.requires_password_change = True
        user.save()

        return Response({
            'success': True,
            'message': 'Password reset successfully'
        }, status=status.HTTP_200_OK)


class CurrentUserProfileView(APIView):
    """Get currently logged-in user profile using auth or X-User-ID header."""
    permission_classes = [AllowAny]

    def get(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({
                'success': False,
                'message': 'Unauthorized'
            }, status=status.HTTP_401_UNAUTHORIZED)

        serializer = UserSerializer(current_user)
        return Response({
            'success': True,
            'user': serializer.data
        }, status=status.HTTP_200_OK)


class CurrentUserProfileUpdateView(APIView):
    """Update current user profile fields."""
    permission_classes = [AllowAny]

    def put(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({
                'success': False,
                'message': 'Unauthorized'
            }, status=status.HTTP_401_UNAUTHORIZED)

        data = request.data

        current_user.first_name = data.get('first_name', current_user.first_name)
        current_user.middle_name = data.get('middle_name', current_user.middle_name)
        current_user.last_name = data.get('last_name', current_user.last_name)
        current_user.email = data.get('email', current_user.email)
        current_user.profile_picture_url = data.get('profile_picture_url', current_user.profile_picture_url)

        birth_date = data.get('birth_date', None)
        if birth_date == "":
            current_user.birth_date = None
        elif birth_date is not None:
            current_user.birth_date = birth_date

        current_user.save()

        serializer = UserSerializer(current_user)
        return Response({
            'success': True,
            'message': 'Profile updated successfully',
            'user': serializer.data
        }, status=status.HTTP_200_OK)


class CurrentUserPasswordResetView(APIView):
    """Reset current user's own password."""
    permission_classes = [AllowAny]

    def post(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({
                'success': False,
                'message': 'Unauthorized'
            }, status=status.HTTP_401_UNAUTHORIZED)

        new_password = request.data.get('new_password')
        if not new_password:
            return Response({
                'success': False,
                'message': 'New password is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        if len(new_password) < 6:
            return Response({
                'success': False,
                'message': 'Password must be at least 6 characters'
            }, status=status.HTTP_400_BAD_REQUEST)

        current_user.set_password(new_password)
        current_user.requires_password_change = False
        current_user.save()

        return Response({
            'success': True,
            'message': 'Password reset successfully'
        }, status=status.HTTP_200_OK)

class ResidentListCreateView(APIView):
    permission_classes = [AllowAny]
    
    def get(self, request):
        residents = Resident.objects.all().order_by('-created_at')
        serializer = ResidentSerializer(residents, many=True)
        return Response({
            'success': True,
            'residents': serializer.data
        }, status=status.HTTP_200_OK)
        
    def post(self, request):
        serializer = ResidentSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response({
                'success': True,
                'message': 'Resident created successfully',
                'resident': serializer.data
            }, status=status.HTTP_201_CREATED)
        return Response({
            'success': False,
            'message': 'Validation failed',
            'errors': serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)


class HouseholdListCreateView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        households = Household.objects.select_related(
            'household_head',
            'household_head_resident',
        ).prefetch_related('members').order_by('-created_at')
        serializer = HouseholdSerializer(households, many=True)
        return Response({'success': True, 'households': serializer.data}, status=status.HTTP_200_OK)

    def post(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)

        house_block_lot_no = (request.data.get('house_block_lot_no') or '').strip()
        street_purok_sitio_subd = (request.data.get('street_purok_sitio_subd') or '').strip()
        barangay = (request.data.get('barangay') or '').strip()
        city_municipality = (request.data.get('city_municipality') or '').strip()
        address = (request.data.get('address') or '').strip()
        if not address:
            address = build_compound_address(
                house_block_lot_no,
                street_purok_sitio_subd,
                barangay,
                city_municipality,
            )
        purok = (request.data.get('purok') or '').strip()
        tenure_type = request.data.get('tenure_type', 'owned')
        status_value = request.data.get('status', 'active')
        head_resident_id = request.data.get('household_head_resident_id')
        member_ids = request.data.get('member_ids') or []
        member_relationships = request.data.get('member_relationships')

        if not address:
            return Response({'success': False, 'message': 'Address is required'}, status=status.HTTP_400_BAD_REQUEST)

        if tenure_type not in ('owned', 'rent'):
            return Response({'success': False, 'message': 'Tenure type must be owned or rent'}, status=status.HTTP_400_BAD_REQUEST)

        if not head_resident_id:
            return Response({'success': False, 'message': 'Head of family is required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            head_resident = Resident.objects.get(pk=int(head_resident_id))
        except (ValueError, Resident.DoesNotExist):
            return Response({'success': False, 'message': 'Selected head of family was not found'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            parsed_member_ids = [int(item) for item in member_ids]
        except (TypeError, ValueError):
            return Response({'success': False, 'message': 'Invalid member list'}, status=status.HTTP_400_BAD_REQUEST)

        if head_resident.id not in parsed_member_ids:
            parsed_member_ids.append(head_resident.id)

        household = Household.objects.create(
            household_head=current_user,
            household_head_resident=head_resident,
            house_block_lot_no=house_block_lot_no or None,
            street_purok_sitio_subd=street_purok_sitio_subd or None,
            barangay=barangay or None,
            city_municipality=city_municipality or None,
            purok=purok or None,
            address=address,
            tenure_type=tenure_type,
            status=status_value if status_value in ('active', 'inactive', 'pending') else 'active',
        )
        if parsed_member_ids:
            sync_household_members(household, parsed_member_ids, member_relationships)

        serializer = HouseholdSerializer(household)
        return Response({'success': True, 'message': 'Household created successfully', 'household': serializer.data}, status=status.HTTP_201_CREATED)


class HouseholdDetailView(APIView):
    permission_classes = [AllowAny]

    def get_object(self, pk):
        try:
            return Household.objects.select_related('household_head', 'household_head_resident').prefetch_related('members').get(pk=pk)
        except Household.DoesNotExist:
            return None

    def put(self, request, pk):
        household = self.get_object(pk)
        if not household:
            return Response({'success': False, 'message': 'Household not found'}, status=status.HTTP_404_NOT_FOUND)

        house_block_lot_no = request.data.get('house_block_lot_no', household.house_block_lot_no)
        street_purok_sitio_subd = request.data.get('street_purok_sitio_subd', household.street_purok_sitio_subd)
        barangay = request.data.get('barangay', household.barangay)
        city_municipality = request.data.get('city_municipality', household.city_municipality)
        address = request.data.get('address', household.address)
        purok = request.data.get('purok', household.purok)
        tenure_type = request.data.get('tenure_type', household.tenure_type)
        status_value = request.data.get('status', household.status)
        head_resident_id = request.data.get('household_head_resident_id')
        member_ids = request.data.get('member_ids')
        member_relationships = request.data.get('member_relationships')

        if tenure_type not in ('owned', 'rent'):
            return Response({'success': False, 'message': 'Tenure type must be owned or rent'}, status=status.HTTP_400_BAD_REQUEST)

        if head_resident_id is not None:
            try:
                household.household_head_resident = Resident.objects.get(pk=int(head_resident_id))
            except (ValueError, Resident.DoesNotExist):
                return Response({'success': False, 'message': 'Selected head of family was not found'}, status=status.HTTP_400_BAD_REQUEST)

        household.house_block_lot_no = house_block_lot_no
        household.street_purok_sitio_subd = street_purok_sitio_subd
        household.barangay = barangay
        household.city_municipality = city_municipality
        household.address = address or build_compound_address(
            house_block_lot_no,
            street_purok_sitio_subd,
            barangay,
            city_municipality,
        )
        household.purok = purok
        household.tenure_type = tenure_type
        if status_value in ('active', 'inactive', 'pending'):
            household.status = status_value
        household.save()

        if member_ids is not None:
            sync_household_members(household, member_ids, member_relationships)

        serializer = HouseholdSerializer(household)
        return Response({'success': True, 'message': 'Household updated successfully', 'household': serializer.data}, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        household = self.get_object(pk)
        if not household:
            return Response({'success': False, 'message': 'Household not found'}, status=status.HTTP_404_NOT_FOUND)

        household.delete()
        return Response({'success': True, 'message': 'Household deleted successfully'}, status=status.HTTP_200_OK)

class ResidentDetailView(APIView):
    permission_classes = [AllowAny]
    
    def get_object(self, pk):
        try:
            return Resident.objects.get(pk=pk)
        except Resident.DoesNotExist:
            return None
            
    def get(self, request, pk):
        resident = self.get_object(pk)
        if not resident:
            return Response({'success': False, 'message': 'Resident not found'}, status=status.HTTP_404_NOT_FOUND)
        serializer = ResidentSerializer(resident)
        return Response({'success': True, 'resident': serializer.data})
        
    def put(self, request, pk):
        current_user = get_current_user_from_request(request)
        resident = self.get_object(pk)
        if not resident:
            return Response({'success': False, 'message': 'Resident not found'}, status=status.HTTP_404_NOT_FOUND)

        reason = request.data.get('reason', '')
        update_data = {
            'first_name': request.data.get('first_name', resident.first_name),
            'last_name': request.data.get('last_name', resident.last_name),
            'middle_name': request.data.get('middle_name', resident.middle_name),
            'suffix': request.data.get('suffix', resident.suffix),
            'birth_date': request.data.get('birth_date', resident.birth_date.isoformat() if resident.birth_date else None),
            'gender': request.data.get('gender', resident.gender),
            'civil_status': request.data.get('civil_status', resident.civil_status),
            'address': request.data.get('address', resident.address),
            'house_block_lot_no': request.data.get('house_block_lot_no', resident.house_block_lot_no),
            'street_purok_sitio_subd': request.data.get('street_purok_sitio_subd', resident.street_purok_sitio_subd),
            'barangay': request.data.get('barangay', resident.barangay),
            'city_municipality': request.data.get('city_municipality', resident.city_municipality),
            'province': request.data.get('province', resident.province),
            'provincial_house_block_lot_no': request.data.get('provincial_house_block_lot_no', resident.provincial_house_block_lot_no),
            'provincial_street_purok_sitio_subd': request.data.get('provincial_street_purok_sitio_subd', resident.provincial_street_purok_sitio_subd),
            'provincial_barangay': request.data.get('provincial_barangay', resident.provincial_barangay),
            'provincial_city_municipality': request.data.get('provincial_city_municipality', resident.provincial_city_municipality),
            'provincial_province': request.data.get('provincial_province', resident.provincial_province),
            'employment_status': request.data.get('employment_status', resident.employment_status),
            'contact_no': request.data.get('contact_no', resident.contact_no),
            'email_address': request.data.get('email_address', resident.email_address),
            'place_of_birth': request.data.get('place_of_birth', resident.place_of_birth),
            'height': request.data.get('height', resident.height),
            'weight': request.data.get('weight', resident.weight),
            'religion': request.data.get('religion', resident.religion),
            'educational_attainment': request.data.get('educational_attainment', resident.educational_attainment),
            'life_status': request.data.get('life_status', resident.life_status),
            'sector': request.data.get('sector', resident.sector),
        }

        if current_user and current_user.role == 'admin':
            if not reason.strip():
                return Response(
                    {'success': False, 'message': 'Reason is required for admin update requests'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            pending_exists = ResidentChangeRequest.objects.filter(
                resident=resident,
                action='update',
                status='pending'
            ).exists()
            if pending_exists:
                return Response(
                    {'success': False, 'message': 'There is already a pending update request for this resident'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            change_request = ResidentChangeRequest.objects.create(
                resident=resident,
                requested_by=current_user,
                action='update',
                reason=reason.strip(),
                original_data=serialize_resident_snapshot(resident),
                proposed_data=update_data,
                status='pending',
            )
            return Response(
                {
                    'success': True,
                    'message': 'Update request submitted for super admin approval',
                    'request_id': change_request.id,
                },
                status=status.HTTP_202_ACCEPTED,
            )

        serializer = ResidentSerializer(resident, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response({'success': True, 'message': 'Resident updated', 'resident': serializer.data})
        return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        
    def delete(self, request, pk):
        current_user = get_current_user_from_request(request)
        resident = self.get_object(pk)
        if not resident:
            return Response({'success': False, 'message': 'Resident not found'}, status=status.HTTP_404_NOT_FOUND)

        reason = request.data.get('reason', '')
        if current_user and current_user.role == 'admin':
            if not reason.strip():
                return Response(
                    {'success': False, 'message': 'Reason is required for admin delete requests'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            pending_exists = ResidentChangeRequest.objects.filter(
                resident=resident,
                action='delete',
                status='pending'
            ).exists()
            if pending_exists:
                return Response(
                    {'success': False, 'message': 'There is already a pending delete request for this resident'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            change_request = ResidentChangeRequest.objects.create(
                resident=resident,
                requested_by=current_user,
                action='delete',
                reason=reason.strip(),
                original_data=serialize_resident_snapshot(resident),
                proposed_data=None,
                status='pending',
            )
            return Response(
                {
                    'success': True,
                    'message': 'Delete request submitted for super admin approval',
                    'request_id': change_request.id,
                },
                status=status.HTTP_202_ACCEPTED,
            )

        resident.delete()
        return Response({'success': True, 'message': 'Resident deleted'})


class ResidentChangeRequestListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)

        queryset = ResidentChangeRequest.objects.select_related('resident', 'requested_by', 'processed_by')
        status_filter = request.query_params.get('status')
        if status_filter in ('pending', 'approved', 'declined'):
            queryset = queryset.filter(status=status_filter)

        if current_user.role == 'admin':
            queryset = queryset.filter(requested_by=current_user)

        serializer = ResidentChangeRequestSerializer(queryset.order_by('-created_at'), many=True)
        return Response({'success': True, 'requests': serializer.data}, status=status.HTTP_200_OK)


class ResidentChangeRequestDecisionView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, pk):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)

        if current_user.role != 'super_admin':
            return Response({'success': False, 'message': 'Only super admins can process requests'}, status=status.HTTP_403_FORBIDDEN)

        decision = request.data.get('decision')
        if decision not in ('approve', 'decline'):
            return Response({'success': False, 'message': 'Decision must be approve or decline'}, status=status.HTTP_400_BAD_REQUEST)

        decision_reason = (request.data.get('decision_reason') or '').strip()
        if decision == 'decline' and not decision_reason:
            return Response({'success': False, 'message': 'Decline reason is required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            change_request = ResidentChangeRequest.objects.select_related('resident').get(pk=pk)
        except ResidentChangeRequest.DoesNotExist:
            return Response({'success': False, 'message': 'Request not found'}, status=status.HTTP_404_NOT_FOUND)

        if change_request.status != 'pending':
            return Response({'success': False, 'message': 'This request is already processed'}, status=status.HTTP_400_BAD_REQUEST)

        if decision == 'approve':
            if change_request.action == 'update':
                resident = change_request.resident
                serializer = ResidentSerializer(resident, data=change_request.proposed_data or {}, partial=True)
                if not serializer.is_valid():
                    return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
                serializer.save()
                change_request.resulting_data = serialize_resident_snapshot(resident)
            elif change_request.action == 'delete':
                change_request.resulting_data = None
                change_request.resident.delete()

            change_request.status = 'approved'
            change_request.decision_reason = decision_reason or None
            result_message = 'Request approved and applied successfully'
        else:
            change_request.status = 'declined'
            change_request.decision_reason = decision_reason
            change_request.resulting_data = change_request.original_data
            result_message = 'Request declined successfully'

        change_request.processed_by = current_user
        change_request.processed_at = timezone.now()
        change_request.save(update_fields=['status', 'decision_reason', 'processed_by', 'processed_at', 'resulting_data', 'updated_at'])

        return Response({'success': True, 'message': result_message}, status=status.HTTP_200_OK)


class AuditTrailListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)

        queryset = ResidentChangeRequest.objects.select_related(
            'resident',
            'requested_by',
            'processed_by'
        ).order_by('-updated_at')

        if current_user.role == 'admin':
            queryset = queryset.filter(requested_by=current_user)

        trails = []
        for item in queryset[:300]:
            trails.append({
                'id': item.id,
                'resident_name': f"{item.resident.first_name} {item.resident.last_name}".strip(),
                'action': item.action,
                'status': item.status,
                'requested_by': item.requested_by.username,
                'processed_by': item.processed_by.username if item.processed_by else None,
                'requested_by_user': {
                    'id': item.requested_by.id,
                    'username': item.requested_by.username,
                    'first_name': item.requested_by.first_name,
                    'last_name': item.requested_by.last_name,
                    'profile_picture_url': item.requested_by.profile_picture_url,
                },
                'processed_by_user': {
                    'id': item.processed_by.id,
                    'username': item.processed_by.username,
                    'first_name': item.processed_by.first_name,
                    'last_name': item.processed_by.last_name,
                    'profile_picture_url': item.processed_by.profile_picture_url,
                } if item.processed_by else None,
                'request_reason': item.reason,
                'decision_reason': item.decision_reason,
                'original_data': item.original_data,
                'proposed_data': item.proposed_data,
                'resulting_data': item.resulting_data,
                'created_at': item.created_at,
                'processed_at': item.processed_at,
            })

        return Response({'success': True, 'trails': trails}, status=status.HTTP_200_OK)
