from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from django.contrib.auth import authenticate
from django.utils import timezone
from .models import User, Resident, Household, HouseholdMember, ResidentChangeRequest, HouseholdChangeRequest, BarangaySettings, AuditLog, Document
from .serializers import (
    UserLoginSerializer,
    UserSerializer,
    ResidentSerializer,
    HouseholdSerializer,
    ResidentChangeRequestSerializer,
    HouseholdChangeRequestSerializer,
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


def get_client_ip(request):
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        ip = x_forwarded_for.split(',')[0].strip()
    else:
        ip = request.META.get('REMOTE_ADDR')
    return ip or '127.0.0.1'


def log_audit_event(action, category='resident', actor=None, actor_name=None, actor_role=None, ip_address=None, target_name=None, target_id=None, status='completed', reason=None, decision_reason=None, details=None, request=None):
    """Universal audit log creator"""
    try:
        if request:
            if not ip_address:
                ip_address = get_client_ip(request)
            if not actor:
                actor = get_current_user_from_request(request)

        if actor and not actor_name:
            actor_name = f"{actor.first_name} {actor.last_name}".strip() or actor.username
            actor_role = actor.get_role_display() if hasattr(actor, 'get_role_display') else (actor.role if hasattr(actor, 'role') else 'Admin')

        return AuditLog.objects.create(
            action=action,
            category=category,
            actor=actor if (actor and getattr(actor, 'id', None)) else None,
            actor_name=actor_name or 'System',
            actor_role=actor_role or 'System',
            ip_address=ip_address or '127.0.0.1',
            target_name=target_name or '-',
            target_id=str(target_id) if target_id else None,
            status=status,
            reason=reason,
            decision_reason=decision_reason,
            details=details or {},
        )
    except Exception as e:
        print(f"Failed to log audit event ({action}): {e}")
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

    if isinstance(member_relationships, list):
        for item in member_relationships:
            if isinstance(item, dict):
                resident_id = item.get('resident_id') or item.get('id')
                relationship = (item.get('relationship') or '').strip()
                family_head_id = item.get('family_head_id')
                try:
                    family_head_id = int(family_head_id) if family_head_id else None
                except (ValueError, TypeError):
                    family_head_id = None

                if resident_id is not None:
                    try:
                        normalized[int(resident_id)] = {
                            'relationship': relationship,
                            'family_head_id': family_head_id
                        }
                    except (TypeError, ValueError):
                        continue
    elif isinstance(member_relationships, dict):
        for resident_id, relationship in member_relationships.items():
            try:
                normalized[int(resident_id)] = {
                    'relationship': (relationship or '').strip(),
                    'family_head_id': None
                }
            except (TypeError, ValueError):
                continue

    return normalized


def sync_household_address_to_members(household, member_ids=None):
    if member_ids is None:
        member_ids = list(HouseholdMember.objects.filter(household=household).values_list('resident_id', flat=True))
        if household.household_head_resident_id and household.household_head_resident_id not in member_ids:
            member_ids.append(household.household_head_resident_id)
            
    if member_ids:
        Resident.objects.filter(id__in=member_ids).update(
            house_block_lot_no=household.house_block_lot_no,
            street_purok_sitio_subd=household.street_purok_sitio_subd,
            barangay=household.barangay,
            city_municipality=household.city_municipality,
            address=household.address
        )
def reassign_household_head_if_needed(household):
    """
    If household has no head, or current head is not an active member,
    automatically assign the oldest living member (by birth_date) as the new head.
    If no members remain, set head to None and mark household as inactive.
    """
    active_members = list(household.members.filter(is_archived=False).order_by('birth_date', 'id'))
    if not active_members:
        household.household_head_resident = None
        household.status = 'inactive'
        household.save(update_fields=['household_head_resident', 'status'])
        return None

    current_head = household.household_head_resident
    if not current_head or current_head.is_archived or current_head.id not in [m.id for m in active_members]:
        new_head = active_members[0]  # Earliest birth_date = oldest member
        household.household_head_resident = new_head
        household.save(update_fields=['household_head_resident'])
        
        # Update membership relationship
        HouseholdMember.objects.filter(household=household, resident=new_head).update(relationship='Head of the Family')
        return new_head
    return current_head


def sync_household_members(household, member_ids, member_relationships=None):
    existing_relationships = {
        membership.resident_id: {
            'relationship': membership.relationship or '',
            'family_head_id': membership.family_head_id
        }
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

    # If the current head is not in the new member list, promote the oldest remaining member
    if household.household_head_resident_id and household.household_head_resident_id not in parsed_member_ids:
        remaining_residents = list(Resident.objects.filter(id__in=parsed_member_ids, is_archived=False).order_by('birth_date', 'id'))
        if remaining_residents:
            household.household_head_resident = remaining_residents[0]
            household.save(update_fields=['household_head_resident'])
        else:
            household.household_head_resident = None
            household.status = 'inactive'
            household.save(update_fields=['household_head_resident', 'status'])

    # Enforce 1 resident = 1 household normalization (prevents duplicate relief/ayuda counting)
    if parsed_member_ids:
        other_memberships = HouseholdMember.objects.filter(
            resident_id__in=parsed_member_ids
        ).exclude(household=household).select_related('household')
        
        affected_other_households = set()
        for membership in other_memberships:
            affected_other_households.add(membership.household)
            membership.delete()
            
        for old_hh in affected_other_households:
            reassign_household_head_if_needed(old_hh)

    HouseholdMember.objects.filter(household=household).delete()
    if parsed_member_ids:
        HouseholdMember.objects.bulk_create(
            [
                HouseholdMember(
                    household=household,
                    resident_id=resident_id,
                    relationship=(
                        'Head of the Family'
                        if resident_id == household.household_head_resident_id
                        else relationship_map.get(resident_id, {}).get('relationship', '').strip()
                    ),
                    family_head_id=relationship_map.get(resident_id, {}).get('family_head_id')
                )
                for resident_id in parsed_member_ids
            ]
        )
        sync_household_address_to_members(household, parsed_member_ids)
    else:
        household.household_head_resident = None
        household.status = 'inactive'
        household.save(update_fields=['household_head_resident', 'status'])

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
        total_residents = Resident.objects.filter(is_archived=False).count()
        
        # Calculate Age Distribution
        from datetime import date
        from .models import Document
        from django.db.models import Count
        
        today = date.today()
        age_distribution = {'0-17': 0, '18-30': 0, '31-59': 0, '60+': 0}
        for r in Resident.objects.filter(is_archived=False).only('birth_date'):
            if r.birth_date:
                age = today.year - r.birth_date.year - ((today.month, today.day) < (r.birth_date.month, r.birth_date.day))
                if age <= 17:
                    age_distribution['0-17'] += 1
                elif age <= 30:
                    age_distribution['18-30'] += 1
                elif age <= 59:
                    age_distribution['31-59'] += 1
                else:
                    age_distribution['60+'] += 1

        # Calculate Top Documents
        top_docs_qs = Document.objects.values('document_type').annotate(count=Count('id')).order_by('-count')[:3]
        top_documents = list(top_docs_qs)

        # Calculate Top Purposes
        purposes_qs = Document.objects.exclude(purpose__exact='').exclude(purpose__isnull=True).values('purpose').annotate(count=Count('id')).order_by('-count')
        document_purposes = list(purposes_qs)

        # Calculate Live Recent Activities (excluding routine login/security events to focus on barangay operations)
        recent_logs = (
            AuditLog.objects.select_related('actor')
            .exclude(action__iexact='LOGIN')
            .exclude(action__iexact='LOGOUT')
            .exclude(action__iexact='USER LOGIN')
            .order_by('-created_at')[:6]
        )
        recent_activities = []
        for item in recent_logs:
            actor_name = item.actor_name or (f"{item.actor.first_name} {item.actor.last_name}".strip() or item.actor.username if item.actor else 'System')
            raw_role = item.actor_role or (item.actor.role if item.actor else 'Super Admin')
            role_label = 'Super Admin' if raw_role == 'super_admin' else 'Admin Staff' if raw_role == 'admin' else raw_role
            
            action_label = item.action.title() if item.action.isupper() else item.action
            if item.target_name and item.target_name not in action_label:
                action_desc = f"{action_label} - {item.target_name}"
            else:
                action_desc = action_label

            recent_activities.append({
                'id': item.id,
                'name': actor_name,
                'role': role_label,
                'action': action_desc,
                'created_at': item.created_at.isoformat() if item.created_at else None,
            })
        
        return Response({
            'success': True,
            'stats': {
                'residents': total_residents,
                'households': Household.objects.filter(is_archived=False).exclude(status='inactive').count(),
                'pending_requests': pending_requests,
                'demographics': {
                    'on_school': Resident.objects.filter(is_archived=False, employment_status='Student').count(),
                    'out_of_school': Resident.objects.filter(is_archived=False, employment_status='Out of School').count(),
                    'senior': Resident.objects.filter(is_archived=False, sector='Senior Citizen').count(),
                    'pwd': Resident.objects.filter(is_archived=False, sector='PWD').count(),
                    'solo_parent': Resident.objects.filter(is_archived=False, sector='Single Parent').count(),
                    'housewife': Resident.objects.filter(is_archived=False, sector='Housewife').count(),
                },
                'age_distribution': age_distribution,
                'top_documents': top_documents,
                'document_purposes': document_purposes,
                'recent_activities': recent_activities,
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
                    log_audit_event(
                        action='USER LOGIN',
                        category='security',
                        actor=user,
                        request=request,
                        target_name=user.username,
                        details={'username': user.username, 'role': user.role}
                    )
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
                    log_audit_event(
                        action='FAILED LOGIN',
                        category='security',
                        actor=user,
                        request=request,
                        target_name=username,
                        status='failed',
                        reason='Account is deactivated',
                        details={'attempted_username': username}
                    )
                    return Response({
                        'success': False,
                        'message': 'Account is inactive'
                    }, status=status.HTTP_401_UNAUTHORIZED)
            else:
                log_audit_event(
                    action='FAILED LOGIN',
                    category='security',
                    actor_name=username or 'Unknown',
                    actor_role='Unknown',
                    request=request,
                    target_name=username or 'Unknown',
                    status='failed',
                    reason='Invalid username or password',
                    details={'attempted_username': username}
                )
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
        current_user = get_current_user_from_request(request)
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

            log_audit_event(
                action='CREATE ACCOUNT',
                category='account',
                actor=current_user,
                request=request,
                target_name=f"{user.first_name} {user.last_name}".strip() or user.username,
                target_id=str(user.id),
                details={
                    'username': user.username,
                    'role': user.role,
                    'email': user.email,
                    'requires_password_change': True
                }
            )
            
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
        current_user = get_current_user_from_request(request)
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

        original_data = {
            'username': user.username,
            'first_name': user.first_name or '',
            'last_name': user.last_name or '',
            'email': user.email or '',
            'role': user.get_role_display(),
        }

        old_role = user.role
        user.first_name = data.get('first_name', user.first_name)
        user.last_name = data.get('last_name', user.last_name)
        user.email = data.get('email', user.email)
        user.username = new_username
        user.role = data.get('role', user.role)
        user.save()

        resulting_data = {
            'username': user.username,
            'first_name': user.first_name or '',
            'last_name': user.last_name or '',
            'email': user.email or '',
            'role': user.get_role_display(),
        }

        action_name = 'UPDATE ROLE' if old_role != user.role else 'UPDATE ACCOUNT'
        log_audit_event(
            action=action_name,
            category='account',
            actor=current_user,
            request=request,
            target_name=f"{user.first_name} {user.last_name}".strip() or user.username,
            target_id=str(user.id),
            details={
                'username': user.username,
                'old_role': old_role,
                'new_role': user.role,
                'email': user.email,
                'original_data': original_data,
                'resulting_data': resulting_data,
            }
        )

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
        current_user = get_current_user_from_request(request)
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

        action_name = 'ACTIVATE ACCOUNT' if user.is_active else 'DEACTIVATE ACCOUNT'
        log_audit_event(
            action=action_name,
            category='account',
            actor=current_user,
            request=request,
            target_name=f"{user.first_name} {user.last_name}".strip() or user.username,
            target_id=str(user.id),
            details={'username': user.username, 'is_active': user.is_active}
        )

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
        current_user = get_current_user_from_request(request)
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

        log_audit_event(
            action='RESET PASSWORD',
            category='account',
            actor=current_user,
            request=request,
            target_name=f"{user.first_name} {user.last_name}".strip() or user.username,
            target_id=str(user.id),
            details={'username': user.username, 'requires_password_change': True}
        )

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

        original_data = {
            'first_name': current_user.first_name or '',
            'middle_name': current_user.middle_name or '',
            'last_name': current_user.last_name or '',
            'email': current_user.email or '',
            'birth_date': str(current_user.birth_date) if current_user.birth_date else '',
        }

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

        resulting_data = {
            'first_name': current_user.first_name or '',
            'middle_name': current_user.middle_name or '',
            'last_name': current_user.last_name or '',
            'email': current_user.email or '',
            'birth_date': str(current_user.birth_date) if current_user.birth_date else '',
        }

        # Log audit trail for user profile update
        log_audit_event(
            action='UPDATE PROFILE',
            category='account',
            actor=current_user,
            target_name=f"{current_user.first_name} {current_user.last_name}".strip() or current_user.username,
            target_id=current_user.id,
            status='completed',
            details={
                'username': current_user.username,
                'email': current_user.email,
                'role': current_user.get_role_display(),
                'original_data': original_data,
                'resulting_data': resulting_data,
            },
            request=request,
        )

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

        log_audit_event(
            action='PASSWORD CHANGE',
            category='security',
            actor=current_user,
            request=request,
            target_name=current_user.username,
            details={'username': current_user.username}
        )

        return Response({
            'success': True,
            'message': 'Password reset successfully'
        }, status=status.HTTP_200_OK)

class ResidentListCreateView(APIView):
    permission_classes = [AllowAny]
    
    def get(self, request):
        residents = Resident.objects.filter(is_archived=False).order_by('-created_at')
        serializer = ResidentSerializer(residents, many=True)
        return Response({
            'success': True,
            'residents': serializer.data
        }, status=status.HTTP_200_OK)
        
    def post(self, request):
        current_user = get_current_user_from_request(request)
        serializer = ResidentSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({
                'success': False,
                'message': 'Validation failed',
                'errors': serializer.errors
            }, status=status.HTTP_400_BAD_REQUEST)

        if current_user and current_user.role == 'admin':
            reason = request.data.get('reason', '').strip()
            if not reason:
                return Response(
                    {'success': False, 'message': 'Reason is required for admin add requests'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            change_request = ResidentChangeRequest.objects.create(
                resident=None,
                requested_by=current_user,
                action='create',
                reason=reason,
                original_data=None,
                proposed_data=request.data,
                status='pending',
            )
            return Response(
                {
                    'success': True,
                    'message': 'Create request submitted for super admin approval',
                    'request_id': change_request.id,
                },
                status=status.HTTP_202_ACCEPTED,
            )

        serializer.is_valid()
        resident = serializer.save()
        log_audit_event(
            action='REGISTER RESIDENT',
            category='resident',
            actor=current_user,
            request=request,
            target_name=f"{resident.first_name} {resident.last_name}".strip(),
            target_id=resident.resident_no,
            details={'resulting_data': serialize_resident_snapshot(resident)}
        )
        return Response({
            'success': True,
            'message': 'Resident created successfully',
            'resident': serializer.data
        }, status=status.HTTP_201_CREATED)


class HouseholdListCreateView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        households = list(Household.objects.filter(is_archived=False).select_related(
            'household_head',
            'household_head_resident',
        ).prefetch_related('members').order_by('-created_at'))
        
        # Self-heal / reconcile any orphaned or headless households
        for h in households:
            if not h.household_head_resident and h.members.count() == 0 and h.status == 'active':
                h.status = 'inactive'
                h.save(update_fields=['status'])
            elif not h.household_head_resident and h.members.count() > 0:
                reassign_household_head_if_needed(h)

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

        if current_user.role == 'admin':
            reason = request.data.get('reason', '').strip()
            if not reason:
                return Response(
                    {'success': False, 'message': 'Reason is required for admin add requests'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            proposed_data = {
                'house_block_lot_no': house_block_lot_no,
                'street_purok_sitio_subd': street_purok_sitio_subd,
                'barangay': barangay,
                'city_municipality': city_municipality,
                'address': address,
                'purok': purok,
                'tenure_type': tenure_type,
                'household_head_resident_id': head_resident_id,
                'status': status_value if status_value in ('active', 'inactive', 'pending') else 'active',
                'member_ids': parsed_member_ids,
                'member_relationships': member_relationships
            }

            change_request = HouseholdChangeRequest.objects.create(
                household=None,
                requested_by=current_user,
                action='create',
                reason=reason,
                original_data=None,
                proposed_data=proposed_data,
                status='pending',
            )
            return Response(
                {
                    'success': True,
                    'message': 'Create request submitted for super admin approval',
                    'request_id': change_request.id,
                },
                status=status.HTTP_202_ACCEPTED,
            )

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
            household = Household.objects.select_related('household_head', 'household_head_resident').prefetch_related('members').get(pk=household.pk)

        log_audit_event(
            action='REGISTER HOUSEHOLD',
            category='household',
            actor=current_user,
            request=request,
            target_name=f"Household {household.household_no or household.id}",
            target_id=household.household_no,
            details={'household_no': household.household_no, 'address': household.address}
        )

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
        current_user = get_current_user_from_request(request)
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

        if current_user and current_user.role == 'admin':
            action_type = 'update'
            if status_value == 'inactive' and household.status != 'inactive':
                action_type = 'archive'
            elif member_ids is not None:
                action_type = 'remove_member'
            
            reason = request.data.get('reason', '')
            if action_type in ('archive', 'remove_member') and not reason.strip():
                return Response(
                    {'success': False, 'message': 'Reason is required for admin archive or member removal requests'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            pending_exists = HouseholdChangeRequest.objects.filter(
                household=household,
                action=action_type,
                status='pending'
            ).exists()
            if pending_exists:
                return Response(
                    {'success': False, 'message': f'There is already a pending {action_type.replace("_", " ")} request for this household'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            proposed_data = {}
            if action_type == 'archive':
                proposed_data['status'] = 'inactive'
            elif action_type == 'remove_member':
                proposed_data['member_ids'] = member_ids
                proposed_data['member_relationships'] = member_relationships
                if head_resident_id is not None:
                    proposed_data['household_head_resident_id'] = head_resident_id
            else:
                proposed_data = {
                    'house_block_lot_no': house_block_lot_no,
                    'street_purok_sitio_subd': street_purok_sitio_subd,
                    'barangay': barangay,
                    'city_municipality': city_municipality,
                    'address': address,
                    'purok': purok,
                    'tenure_type': tenure_type,
                    'household_head_resident_id': head_resident_id,
                }

            change_request = HouseholdChangeRequest.objects.create(
                household=household,
                requested_by=current_user,
                action=action_type,
                reason=reason.strip() or 'Admin Update',
                original_data=HouseholdSerializer(household).data,
                proposed_data=proposed_data,
                status='pending',
            )
            return Response(
                {
                    'success': True,
                    'message': f'{action_type.replace("_", " ").capitalize()} request submitted for super admin approval',
                    'request_id': change_request.id,
                },
                status=status.HTTP_202_ACCEPTED,
            )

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
        else:
            sync_household_address_to_members(household)
            
        household = self.get_object(pk)

        log_audit_event(
            action='UPDATE HOUSEHOLD',
            category='household',
            actor=current_user,
            request=request,
            target_name=f"Household {household.household_no or household.id}",
            target_id=household.household_no,
            details={'resulting_data': HouseholdSerializer(household).data}
        )

        serializer = HouseholdSerializer(household)
        return Response({'success': True, 'message': 'Household updated successfully', 'household': serializer.data}, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        current_user = get_current_user_from_request(request)
        household = self.get_object(pk)
        if not household:
            return Response({'success': False, 'message': 'Household not found'}, status=status.HTTP_404_NOT_FOUND)

        household.is_archived = True
        household.status = 'inactive'
        household.save()

        log_audit_event(
            action='ARCHIVE HOUSEHOLD',
            category='household',
            actor=current_user,
            request=request,
            target_name=f"Household {household.household_no or household.id}",
            target_id=household.household_no,
            details={'status': 'inactive', 'is_archived': True}
        )

        return Response({'success': True, 'message': 'Household archived successfully'}, status=status.HTTP_200_OK)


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

        original_snapshot = serialize_resident_snapshot(resident)
        serializer = ResidentSerializer(resident, data=request.data, partial=True)
        if serializer.is_valid():
            updated_res = serializer.save()
            log_audit_event(
                action='UPDATE RESIDENT PROFILE',
                category='resident',
                actor=current_user,
                request=request,
                target_name=f"{updated_res.first_name} {updated_res.last_name}".strip(),
                target_id=updated_res.resident_no,
                details={
                    'original_data': original_snapshot,
                    'resulting_data': serialize_resident_snapshot(updated_res)
                }
            )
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

        resident.is_archived = True
        resident.save()

        # Reassign head if resident was a household head
        affected_households = Household.objects.filter(household_head_resident=resident)
        for hh in affected_households:
            reassign_household_head_if_needed(hh)

        log_audit_event(
            action='ARCHIVE RESIDENT',
            category='resident',
            actor=current_user,
            request=request,
            target_name=f"{resident.first_name} {resident.last_name}".strip(),
            target_id=resident.resident_no,
            reason=reason or 'Archived by Super Admin',
            details={'original_data': serialize_resident_snapshot(resident)}
        )

        return Response({'success': True, 'message': 'Resident archived successfully'})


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
        if not decision_reason:
            return Response({'success': False, 'message': 'Decision reason is required'}, status=status.HTTP_400_BAD_REQUEST)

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
            elif change_request.action == 'create':
                serializer = ResidentSerializer(data=change_request.proposed_data or {})
                if not serializer.is_valid():
                    return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
                resident = serializer.save()
                change_request.resident = resident
                change_request.resulting_data = serialize_resident_snapshot(resident)

                # Process household details from proposed_data
                prop_data = change_request.proposed_data or {}
                household_role = prop_data.get('household_role')
                household_id = prop_data.get('household_id')
                tenure_type = prop_data.get('tenure_type', 'owned')

                house_block_lot_no = prop_data.get('house_block_lot_no', '')
                street_purok_sitio_subd = prop_data.get('street_purok_sitio_subd', '')
                barangay = prop_data.get('barangay', '')
                city_municipality = prop_data.get('city_municipality', '')
                province = prop_data.get('province', '')

                # Build address
                address_parts = [
                    house_block_lot_no,
                    street_purok_sitio_subd,
                    barangay or 'Malaruhat',
                    city_municipality or 'Tuy',
                    province or 'Batangas'
                ]
                resolved_address = ", ".join(filter(None, [str(p).strip() for p in address_parts]))

                matching_household = None
                if household_role == 'member' and household_id:
                    try:
                        matching_household = Household.objects.get(pk=int(household_id))
                    except (ValueError, Household.DoesNotExist):
                        pass

                if not matching_household and house_block_lot_no and street_purok_sitio_subd:
                    matching_household = Household.objects.filter(
                        house_block_lot_no__iexact=house_block_lot_no.strip(),
                        street_purok_sitio_subd__iexact=street_purok_sitio_subd.strip()
                    ).first()

                if matching_household:
                    # Update existing household
                    existing_member_ids = list(matching_household.members.values_list('id', flat=True))
                    if resident.id not in existing_member_ids:
                        existing_member_ids.append(resident.id)
                    
                    relationships = {}
                    if household_role == 'head':
                        matching_household.household_head_resident = resident
                        relationships[resident.id] = 'Head of the Family'
                        matching_household.save()
                    else:
                        relationships[resident.id] = ''
                        
                    sync_household_members(matching_household, existing_member_ids, relationships)
                else:
                    # Create new household
                    new_hh = Household.objects.create(
                        household_head=change_request.requested_by,
                        household_head_resident=resident,
                        house_block_lot_no=house_block_lot_no,
                        street_purok_sitio_subd=street_purok_sitio_subd,
                        barangay=barangay or 'Malaruhat',
                        city_municipality=city_municipality or 'Tuy',
                        address=resolved_address,
                        tenure_type=tenure_type,
                        status='active'
                    )
                    HouseholdMember.objects.create(
                        household=new_hh,
                        resident=resident,
                        relationship='Head of the Family'
                    )
            elif change_request.action == 'delete':
                change_request.resulting_data = None
                resident = change_request.resident
                resident.is_archived = True
                resident.save()
                affected_households = Household.objects.filter(household_head_resident=resident)
                for hh in affected_households:
                    reassign_household_head_if_needed(hh)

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


class ResidentChangeRequestCancelView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, pk):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)

        try:
            change_request = ResidentChangeRequest.objects.select_related('resident', 'requested_by').get(pk=pk)
        except ResidentChangeRequest.DoesNotExist:
            return Response({'success': False, 'message': 'Request not found'}, status=status.HTTP_404_NOT_FOUND)

        if change_request.status != 'pending':
            return Response({'success': False, 'message': f'Cannot cancel a request that is already {change_request.status}'}, status=status.HTTP_400_BAD_REQUEST)

        if current_user.role != 'super_admin' and change_request.requested_by != current_user:
            return Response({'success': False, 'message': 'You can only cancel your own pending requests'}, status=status.HTTP_403_FORBIDDEN)

        reason = (request.data.get('reason') or '').strip() or 'Cancelled by requester'
        change_request.status = 'cancelled'
        change_request.decision_reason = reason
        change_request.save(update_fields=['status', 'decision_reason', 'updated_at'])

        target_name = f"{change_request.resident.first_name} {change_request.resident.last_name}".strip() if change_request.resident else (
            f"{change_request.proposed_data.get('first_name', '')} {change_request.proposed_data.get('last_name', '')}".strip() if change_request.proposed_data else 'Resident'
        )

        log_audit_event(
            action='CANCEL RESIDENT REQUEST',
            category='resident',
            actor=current_user,
            request=request,
            target_name=target_name,
            target_id=str(change_request.id),
            reason=reason,
            details={'action': change_request.action, 'request_id': change_request.id}
        )

        return Response({'success': True, 'message': 'Request cancelled successfully'}, status=status.HTTP_200_OK)


class AuditTrailListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)

        resident_qs = ResidentChangeRequest.objects.select_related(
            'resident',
            'requested_by',
            'processed_by'
        )

        household_qs = HouseholdChangeRequest.objects.select_related(
            'household',
            'requested_by',
            'processed_by'
        )

        audit_logs_qs = AuditLog.objects.select_related('actor')

        if current_user.role == 'admin':
            resident_qs = resident_qs.filter(requested_by=current_user)
            household_qs = household_qs.filter(requested_by=current_user)
            audit_logs_qs = audit_logs_qs.filter(actor=current_user)

        trails = []

        # Action normalization maps
        res_action_map = {
            'create': 'REGISTER RESIDENT',
            'update': 'UPDATE RESIDENT PROFILE',
            'delete': 'ARCHIVE RESIDENT',
        }
        hh_action_map = {
            'create': 'REGISTER HOUSEHOLD',
            'update': 'UPDATE HOUSEHOLD',
            'remove_member': 'REMOVE MEMBER',
            'archive': 'ARCHIVE HOUSEHOLD',
        }

        # 1. AuditLog entries
        for item in audit_logs_qs[:300]:
            trails.append({
                'id': f"log_{item.id}",
                'raw_id': item.id,
                'type': item.category,
                'category': item.category,
                'resident_name': item.target_name or 'System Target',
                'target_name': item.target_name,
                'target_id': item.target_id,
                'action': item.action,
                'status': item.status,
                'requested_by': item.actor_name or (item.actor.username if item.actor else 'System'),
                'processed_by': None,
                'requested_by_user': {
                    'id': item.actor.id if item.actor else None,
                    'username': item.actor.username if item.actor else (item.actor_name or 'System'),
                    'first_name': item.actor.first_name if item.actor else (item.actor_name or 'System'),
                    'last_name': item.actor.last_name if item.actor else '',
                    'profile_picture_url': item.actor.profile_picture_url if item.actor else '',
                    'role': item.actor_role or (item.actor.role if item.actor else 'Admin'),
                } if item.actor else {
                    'id': None,
                    'username': item.actor_name or 'System',
                    'first_name': item.actor_name or 'System',
                    'last_name': '',
                    'profile_picture_url': '',
                    'role': item.actor_role or 'System',
                },
                'processed_by_user': None,
                'request_reason': item.reason,
                'decision_reason': item.decision_reason,
                'original_data': item.details.get('original_data') if isinstance(item.details, dict) else None,
                'proposed_data': item.details.get('proposed_data') if isinstance(item.details, dict) else None,
                'resulting_data': item.details.get('resulting_data') if isinstance(item.details, dict) else None,
                'details': item.details or {},
                'created_at': item.created_at,
                'processed_at': item.created_at,
                'request_ip': item.ip_address or '127.0.0.1',
                'processed_ip': item.ip_address or '127.0.0.1',
            })

        # 2. Resident change requests
        for item in resident_qs[:200]:
            resident_name = ""
            if item.resident:
                resident_name = f"{item.resident.first_name or ''} {item.resident.last_name or ''}".strip()
            if not resident_name and item.proposed_data and isinstance(item.proposed_data, dict):
                resident_name = f"{item.proposed_data.get('first_name', '')} {item.proposed_data.get('last_name', '')}".strip()
            if not resident_name and item.original_data and isinstance(item.original_data, dict):
                resident_name = f"{item.original_data.get('first_name', '')} {item.original_data.get('last_name', '')}".strip()
            if not resident_name:
                resident_name = "Resident Record"

            trails.append({
                'id': f"res_{item.id}",
                'raw_id': item.id,
                'type': 'resident',
                'category': 'resident',
                'resident_name': resident_name,
                'target_name': resident_name,
                'target_id': item.resident.resident_no if item.resident else None,
                'action': res_action_map.get(item.action, item.action.upper()),
                'status': item.status,
                'requested_by': item.requested_by.username if item.requested_by else 'System',
                'processed_by': item.processed_by.username if item.processed_by else None,
                'requested_by_user': {
                    'id': item.requested_by.id,
                    'username': item.requested_by.username,
                    'first_name': item.requested_by.first_name,
                    'last_name': item.requested_by.last_name,
                    'profile_picture_url': item.requested_by.profile_picture_url,
                    'role': item.requested_by.role,
                } if item.requested_by else None,
                'processed_by_user': {
                    'id': item.processed_by.id,
                    'username': item.processed_by.username,
                    'first_name': item.processed_by.first_name,
                    'last_name': item.processed_by.last_name,
                    'profile_picture_url': item.processed_by.profile_picture_url,
                    'role': item.processed_by.role,
                } if item.processed_by else None,
                'request_reason': item.reason,
                'decision_reason': item.decision_reason,
                'original_data': item.original_data,
                'proposed_data': item.proposed_data,
                'resulting_data': item.resulting_data,
                'details': {
                    'original_data': item.original_data,
                    'proposed_data': item.proposed_data,
                    'resulting_data': item.resulting_data,
                },
                'created_at': item.created_at,
                'processed_at': item.processed_at,
                'request_ip': getattr(item, 'request_ip', None) or '127.0.0.1',
                'processed_ip': getattr(item, 'processed_ip', None) or ('127.0.0.1' if item.processed_by else None),
            })

        # 3. Household change requests
        for item in household_qs[:200]:
            target_name = ""
            if item.household:
                target_name = f"Household {item.household.household_no or item.household.id}"
            elif item.proposed_data and isinstance(item.proposed_data, dict):
                target_name = item.proposed_data.get('household_no') or item.proposed_data.get('resident_name') or "Household Record"
            else:
                target_name = "Household Record"

            trails.append({
                'id': f"hh_{item.id}",
                'raw_id': item.id,
                'type': 'household',
                'category': 'household',
                'resident_name': target_name,
                'target_name': target_name,
                'target_id': item.household.household_no if item.household else None,
                'action': hh_action_map.get(item.action, item.action.upper()),
                'status': item.status,
                'requested_by': item.requested_by.username if item.requested_by else 'System',
                'processed_by': item.processed_by.username if item.processed_by else None,
                'requested_by_user': {
                    'id': item.requested_by.id,
                    'username': item.requested_by.username,
                    'first_name': item.requested_by.first_name,
                    'last_name': item.requested_by.last_name,
                    'profile_picture_url': item.requested_by.profile_picture_url,
                    'role': item.requested_by.role,
                } if item.requested_by else None,
                'processed_by_user': {
                    'id': item.processed_by.id,
                    'username': item.processed_by.username,
                    'first_name': item.processed_by.first_name,
                    'last_name': item.processed_by.last_name,
                    'profile_picture_url': item.processed_by.profile_picture_url,
                    'role': item.processed_by.role,
                } if item.processed_by else None,
                'request_reason': item.reason,
                'decision_reason': item.decision_reason,
                'original_data': item.original_data,
                'proposed_data': item.proposed_data,
                'resulting_data': item.resulting_data,
                'details': {
                    'original_data': item.original_data,
                    'proposed_data': item.proposed_data,
                    'resulting_data': item.resulting_data,
                },
                'created_at': item.created_at,
                'processed_at': item.processed_at,
                'request_ip': getattr(item, 'request_ip', None) or '127.0.0.1',
                'processed_ip': getattr(item, 'processed_ip', None) or ('127.0.0.1' if item.processed_by else None),
            })

        trails.sort(key=lambda x: str(x['created_at'] or ''), reverse=True)

        return Response({'success': True, 'trails': trails}, status=status.HTTP_200_OK)


class LogExportView(APIView):
    """Log an export or import event performed by Super Admin"""
    permission_classes = [AllowAny]

    def post(self, request):
        current_user = get_current_user_from_request(request)
        action_name = request.data.get('action', 'EXPORT RESIDENT DATA')
        category = request.data.get('category', 'security')
        target_name = request.data.get('target_name', 'Resident Population Database')
        details = request.data.get('details', {})

        log = log_audit_event(
            action=action_name,
            category=category,
            actor=current_user,
            request=request,
            target_name=target_name,
            details=details
        )
        return Response({'success': True, 'log_id': log.id if log else None}, status=status.HTTP_200_OK)


class HouseholdChangeRequestListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)

        queryset = HouseholdChangeRequest.objects.select_related('household', 'requested_by', 'processed_by')
        status_filter = request.query_params.get('status')
        if status_filter in ('pending', 'approved', 'declined'):
            queryset = queryset.filter(status=status_filter)

        if current_user.role == 'admin':
            queryset = queryset.filter(requested_by=current_user)

        serializer = HouseholdChangeRequestSerializer(queryset.order_by('-created_at'), many=True)
        return Response({'success': True, 'requests': serializer.data}, status=status.HTTP_200_OK)


class HouseholdChangeRequestDecisionView(APIView):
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
        if not decision_reason:
            return Response({'success': False, 'message': 'Decision reason is required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            change_request = HouseholdChangeRequest.objects.select_related('household').get(pk=pk)
        except HouseholdChangeRequest.DoesNotExist:
            return Response({'success': False, 'message': 'Request not found'}, status=status.HTTP_404_NOT_FOUND)

        if change_request.status != 'pending':
            return Response({'success': False, 'message': 'This request is already processed'}, status=status.HTTP_400_BAD_REQUEST)

        if decision == 'approve':
            if change_request.action == 'create':
                head_resident_id = change_request.proposed_data.get('household_head_resident_id')
                try:
                    head_resident = Resident.objects.get(pk=int(head_resident_id))
                except (ValueError, Resident.DoesNotExist, TypeError):
                    return Response({'success': False, 'message': 'Selected head of family was not found'}, status=status.HTTP_400_BAD_REQUEST)
                
                household = Household.objects.create(
                    household_head=change_request.requested_by,
                    household_head_resident=head_resident,
                    house_block_lot_no=change_request.proposed_data.get('house_block_lot_no'),
                    street_purok_sitio_subd=change_request.proposed_data.get('street_purok_sitio_subd'),
                    barangay=change_request.proposed_data.get('barangay'),
                    city_municipality=change_request.proposed_data.get('city_municipality'),
                    purok=change_request.proposed_data.get('purok'),
                    address=change_request.proposed_data.get('address'),
                    tenure_type=change_request.proposed_data.get('tenure_type', 'owned'),
                    status=change_request.proposed_data.get('status', 'active'),
                )
                member_ids = change_request.proposed_data.get('member_ids', [])
                member_relationships = change_request.proposed_data.get('member_relationships')
                if member_ids:
                    sync_household_members(household, member_ids, member_relationships)
                
                change_request.household = household
            else:
                household = change_request.household
                if change_request.action == 'archive':
                    household.status = 'inactive'
                    household.is_archived = True
                    household.save()
                elif change_request.action == 'remove_member':
                    member_ids = change_request.proposed_data.get('member_ids')
                    member_relationships = change_request.proposed_data.get('member_relationships')
                    new_head_id = change_request.proposed_data.get('household_head_resident_id')
                    if new_head_id is not None:
                        try:
                            household.household_head_resident = Resident.objects.get(pk=int(new_head_id))
                            household.save(update_fields=['household_head_resident'])
                        except (ValueError, Resident.DoesNotExist, TypeError):
                            pass
                    sync_household_members(household, member_ids, member_relationships)
                elif change_request.action == 'update':
                    serializer = HouseholdSerializer(household, data=change_request.proposed_data or {}, partial=True)
                    if not serializer.is_valid():
                        return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
                    serializer.save()
                    sync_household_address_to_members(household)

            change_request.resulting_data = HouseholdSerializer(change_request.household).data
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


class HouseholdChangeRequestCancelView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, pk):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)

        try:
            change_request = HouseholdChangeRequest.objects.select_related('household', 'requested_by').get(pk=pk)
        except HouseholdChangeRequest.DoesNotExist:
            return Response({'success': False, 'message': 'Request not found'}, status=status.HTTP_404_NOT_FOUND)

        if change_request.status != 'pending':
            return Response({'success': False, 'message': f'Cannot cancel a request that is already {change_request.status}'}, status=status.HTTP_400_BAD_REQUEST)

        if current_user.role != 'super_admin' and change_request.requested_by != current_user:
            return Response({'success': False, 'message': 'You can only cancel your own pending requests'}, status=status.HTTP_403_FORBIDDEN)

        reason = (request.data.get('reason') or '').strip() or 'Cancelled by requester'
        change_request.status = 'cancelled'
        change_request.decision_reason = reason
        change_request.save(update_fields=['status', 'decision_reason', 'updated_at'])

        target_name = change_request.household.household_no if change_request.household else 'New Household'

        log_audit_event(
            action='CANCEL HOUSEHOLD REQUEST',
            category='household',
            actor=current_user,
            request=request,
            target_name=target_name,
            target_id=str(change_request.id),
            reason=reason,
            details={'action': change_request.action, 'request_id': change_request.id}
        )

        return Response({'success': True, 'message': 'Household request cancelled successfully'}, status=status.HTTP_200_OK)


class ArchiveView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user or current_user.role != 'super_admin':
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)

        archived_residents = Resident.objects.filter(is_archived=True).distinct().order_by('-updated_at')
        archived_households = Household.objects.filter(is_archived=True).select_related('household_head_resident').prefetch_related('members').distinct().order_by('-updated_at')

        res_serializer = ResidentSerializer(archived_residents, many=True)
        hh_serializer = HouseholdSerializer(archived_households, many=True)

        return Response({
            'success': True,
            'residents': res_serializer.data,
            'households': hh_serializer.data
        }, status=status.HTTP_200_OK)

    def post(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user or current_user.role != 'super_admin':
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)

        action_type = request.data.get('type')
        item_id = request.data.get('id')

        if action_type == 'resident':
            try:
                resident = Resident.objects.get(pk=item_id)
                resident.is_archived = False
                resident.save()

                log_audit_event(
                    action='RESTORE RESIDENT',
                    category='resident',
                    actor=current_user,
                    request=request,
                    target_name=f"{resident.first_name} {resident.last_name}".strip(),
                    target_id=resident.resident_no,
                    details={'resulting_data': serialize_resident_snapshot(resident)}
                )

                return Response({'success': True, 'message': 'Resident restored successfully'})
            except Resident.DoesNotExist:
                return Response({'success': False, 'message': 'Resident not found'}, status=status.HTTP_404_NOT_FOUND)
        elif action_type == 'household':
            try:
                household = Household.objects.get(pk=item_id)
                household.is_archived = False
                household.status = 'active'
                household.save()

                log_audit_event(
                    action='RESTORE HOUSEHOLD',
                    category='household',
                    actor=current_user,
                    request=request,
                    target_name=f"Household {household.household_no or household.id}",
                    target_id=household.household_no,
                    details={'status': 'active'}
                )

                return Response({'success': True, 'message': 'Household restored successfully'})
            except Household.DoesNotExist:
                return Response({'success': False, 'message': 'Household not found'}, status=status.HTTP_404_NOT_FOUND)

        return Response({'success': False, 'message': 'Invalid type'}, status=status.HTTP_400_BAD_REQUEST)


class BarangaySettingsView(APIView):
    """API View for getting and updating global Barangay Information."""
    permission_classes = [AllowAny]

    def get(self, request):
        settings = BarangaySettings.get_settings()
        data = {
            'name': settings.name,
            'description': settings.description,
            'email': settings.email,
            'phone': settings.phone,
            'logo': settings.logo_base64
        }
        return Response({'success': True, 'data': data}, status=status.HTTP_200_OK)

    def put(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user or current_user.role not in ['super_admin', 'admin']:
            return Response({'success': False, 'message': 'Unauthorized to update settings'}, status=status.HTTP_401_UNAUTHORIZED)
        
        settings = BarangaySettings.get_settings()
        
        settings.name = request.data.get('name', settings.name)
        settings.description = request.data.get('description', settings.description)
        settings.email = request.data.get('email', settings.email)
        settings.phone = request.data.get('phone', settings.phone)
        
        # update logo if provided
        logo = request.data.get('logo')
        if logo is not None:
            settings.logo_base64 = logo

        settings.save()

        log_audit_event(
            action='UPDATE BARANGAY SETTINGS',
            category='settings',
            actor=current_user,
            request=request,
            target_name=settings.name,
            details={
                'name': settings.name,
                'email': settings.email,
                'phone': settings.phone,
                'description': settings.description
            }
        )

        data = {
            'name': settings.name,
            'description': settings.description,
            'email': settings.email,
            'phone': settings.phone,
            'logo': settings.logo_base64
        }
        
        return Response({'success': True, 'message': 'Barangay settings updated successfully', 'data': data}, status=status.HTTP_200_OK)


class DocumentLogView(APIView):
    """Log a generated document directly as completed."""
    permission_classes = [AllowAny]

    def post(self, request):
        current_user = get_current_user_from_request(request)
        resident_id = request.data.get('resident_id')
        document_type = request.data.get('document_type')
        purpose = request.data.get('purpose', '')
        custom_recipient_name = (request.data.get('recipient_name') or '').strip()
        custom_address = (request.data.get('address') or '').strip()

        if not document_type:
            return Response({'success': False, 'message': 'Missing document type'}, status=status.HTTP_400_BAD_REQUEST)

        resident = None
        if resident_id:
            try:
                resident = Resident.objects.get(pk=resident_id)
            except Exception:
                pass

        recipient_name = (
            f"{resident.first_name} {resident.last_name}".strip()
            if resident
            else (custom_recipient_name or 'Walk-in Resident')
        )
        address_value = (resident.address if resident else custom_address) or ''

        document = Document.objects.create(
            resident=resident,
            document_type=document_type,
            purpose=purpose,
            status='completed'
        )

        doc_type_display = dict(Document.DOC_TYPES).get(document_type, document_type.replace('_', ' ').title()) if hasattr(Document, 'DOC_TYPES') else document_type.replace('_', ' ').title()

        log_audit_event(
            action='ISSUE DOCUMENT',
            category='document',
            actor=current_user,
            request=request,
            target_name=recipient_name,
            target_id=str(document.id),
            details={
                'document_type': doc_type_display,
                'purpose': purpose or 'General Requirement',
                'recipient_name': recipient_name,
                'resident_no': resident.resident_no if resident else 'N/A (Manual Entry)',
                'address': address_value,
            }
        )

        return Response({
            'success': True,
            'message': 'Document logged successfully',
            'document_id': document.id
        }, status=status.HTTP_201_CREATED)


class DocumentStatsView(APIView):
    """Analytics specific to Document Requests with time filtering."""
    permission_classes = [AllowAny]

    def get(self, request):
        from django.db.models import Count
        import datetime

        time_filter = request.query_params.get('time_filter', 'all_time')
        qs = Document.objects.all()
        now = timezone.now()
        if time_filter == 'this_month':
            qs = qs.filter(request_date__year=now.year, request_date__month=now.month)
        elif time_filter == 'last_month':
            last_month = now.replace(day=1) - datetime.timedelta(days=1)
            qs = qs.filter(request_date__year=last_month.year, request_date__month=last_month.month)
        elif time_filter == 'this_year':
            qs = qs.filter(request_date__year=now.year)
            
        purposes_qs = qs.exclude(purpose__exact='').exclude(purpose__isnull=True).values('purpose').annotate(count=Count('id')).order_by('-count')
        document_purposes = list(purposes_qs)
        
        return Response({
            'success': True,
            'stats': {
                'document_purposes': document_purposes,
            }
        }, status=status.HTTP_200_OK)
