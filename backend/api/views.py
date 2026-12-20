import math
import datetime
import io
import zipfile
import re
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape as xml_escape
from django.http import FileResponse, HttpResponse
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from django.conf import settings as django_settings
from django.contrib.auth import authenticate
from django.core import signing
from django.utils import timezone
from django.db import transaction
from django.db.models import Q
from .models import (
    User, Resident, ResidentSectorId, Household, HouseholdMember,
    ResidentChangeRequest, HouseholdChangeRequest, BarangaySettings,
    AuditLog, Document, LoginAttempt,
)
from .serializers import (
    UserLoginSerializer,
    UserSerializer,
    ResidentSerializer,
    ArchivedResidentSerializer,
    HouseholdSerializer,
    ArchivedHouseholdSerializer,
    DocumentSerializer,
    ResidentChangeRequestSerializer,
    HouseholdChangeRequestSerializer,
)
from .backup_service import create_downloadable_backup


ACCESS_TOKEN_SALT = 'barangay-access-token-v1'


def get_access_token_ttl():
    return int(getattr(django_settings, 'ACCESS_TOKEN_TTL_SECONDS', 1800))


def get_idle_timeout_seconds():
    return int(getattr(django_settings, 'IDLE_TIMEOUT_SECONDS', 900))


def issue_access_token(user):
    """Issue a cryptographically signed short-lived access token bound to user role & password hash."""
    payload = {
        'uid': user.id,
        'role': user.role,
        'pwh': (user.password or '')[-16:],
    }
    return signing.dumps(payload, salt=ACCESS_TOKEN_SALT)


def verify_access_token(token):
    """Verify signed token signature, TTL expiry, active status, role, and password hash."""
    if not token:
        return None
    try:
        payload = signing.loads(token, salt=ACCESS_TOKEN_SALT, max_age=get_access_token_ttl())
    except (signing.SignatureExpired, signing.BadSignature, TypeError, ValueError):
        return None

    uid = payload.get('uid')
    if not uid:
        return None
    try:
        user = User.objects.get(pk=int(uid), is_active=True)
    except (ValueError, TypeError, User.DoesNotExist):
        return None

    if user.role != payload.get('role'):
        return None
    if (user.password or '')[-16:] != payload.get('pwh'):
        return None
    return user


def get_current_user_from_request(request):
    """Resolve authenticated active user from Django session or signed Bearer token (spoofable X-User-ID rejected)."""
    if request.user and request.user.is_authenticated:
        return request.user if getattr(request.user, 'is_active', False) else None

    auth_header = (request.headers.get('Authorization') or request.META.get('HTTP_AUTHORIZATION') or '').strip()
    if auth_header.lower().startswith('bearer '):
        raw_token = auth_header[7:].strip()
        return verify_access_token(raw_token)

    return None


def require_auth(request):
    """Return (user, None) if authenticated, else (None, 401 Response)."""
    user = get_current_user_from_request(request)
    if not user:
        return None, Response({'success': False, 'message': 'Authentication credentials were not provided or have expired'}, status=status.HTTP_401_UNAUTHORIZED)
    return user, None


def require_super_admin(request):
    """Return (user, None) if authenticated Super Admin, else (None, 401/403 Response)."""
    user, err = require_auth(request)
    if err:
        return None, err
    if user.role != 'super_admin':
        return None, Response({'success': False, 'message': 'Forbidden: Super Admin privileges required'}, status=status.HTTP_403_FORBIDDEN)
    return user, None


def get_client_ip(request):
    # Forwarded headers are supplied by clients too. Only a configured reverse
    # proxy may tell us the original address used for login throttling.
    peer_ip = request.META.get('REMOTE_ADDR')
    trusted_proxies = getattr(django_settings, 'TRUSTED_PROXY_IPS', ())
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if peer_ip in trusted_proxies and x_forwarded_for:
        ip = x_forwarded_for.split(',')[0].strip()
    else:
        ip = peer_ip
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

    membership = (HouseholdMember.objects.filter(resident=resident, household__is_archived=False)
                  .select_related('household').order_by('household_id').first())
    household = membership.household if membership else (Household.objects.filter(
        household_head_resident=resident, is_archived=False).order_by('id').first())
    sector_id = (ResidentSectorId.objects.filter(resident=resident, kind=resident.sector).first()
                 if resident.sector in ('PWD', 'Single Parent') else None)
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
        'is_indigent': resident.is_indigent,
        'province': resident.province,
        'provincial_house_block_lot_no': resident.provincial_house_block_lot_no,
        'provincial_street_purok_sitio_subd': resident.provincial_street_purok_sitio_subd,
        'provincial_barangay': resident.provincial_barangay,
        'provincial_city_municipality': resident.provincial_city_municipality,
        'provincial_province': resident.provincial_province,
        'household_no': household.household_no if household else None,
        'household_role': ('head' if household.household_head_resident_id == resident.id else 'member') if household else None,
        'relationship_to_head': (membership.relationship if membership and household.household_head_resident_id != resident.id else None) if household else None,
        'tenure_type': household.tenure_type if household else None,
        'has_issued_sector_id': bool(sector_id),
        'sector_id_issued_on': sector_id.issued_on.isoformat() if sector_id else None,
        'sector_id_expires_on': sector_id.expires_on.isoformat() if sector_id and sector_id.expires_on else None,
        'sector_id_lifetime': sector_id.lifetime if sector_id else None,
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


def validate_family_heads(member_ids, member_relationships, primary_head_id):
    """Reject ambiguous family heads before saving or requesting a household change."""
    if not isinstance(member_relationships, list) or member_ids is None:
        return None
    try:
        ids = {int(value) for value in member_ids}
        primary = int(primary_head_id) if primary_head_id else None
        for rel in member_relationships:
            resident_id = int(rel.get('resident_id') or rel.get('id'))
            family_head = int(rel['family_head_id']) if rel.get('family_head_id') else primary
            if resident_id not in ids:
                return 'Check the household member list.'
            if (rel.get('relationship') or '').strip().casefold() == 'head of the family' and resident_id != family_head:
                return 'A family can have only one head. Choose a relationship for the other member.'
    except (TypeError, ValueError, KeyError, AttributeError):
        return 'Check the household members and family heads.'
    return None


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
def format_user_summary(user):
    if not user:
        return None
    full_name = f"{user.first_name or ''} {user.last_name or ''}".strip() or user.username
    return {
        'id': user.id,
        'username': user.username,
        'full_name': full_name,
        'role': user.get_role_display() if hasattr(user, 'get_role_display') else (user.role or ''),
    }


def reassign_household_head_if_needed(household, archive_reason=None, archived_by=None, archive_approved_by=None):
    """
    If household has no head, or current head is not an active member,
    automatically assign the oldest living member (by birth_date) as the new head.
    If no members remain, clear head and move household to archive (inactive + is_archived).
    """
    active_members = list(household.members.filter(is_archived=False, life_status='Alive').order_by('birth_date', 'id'))
    if not active_members:
        household.household_head_resident = None
        household.status = 'inactive'
        household.is_archived = True
        household.archive_reason = archive_reason or household.archive_reason or 'Auto-archived: no active residents remaining in this household.'
        household.archived_at = timezone.now()
        if archived_by is not None:
            household.archived_by = archived_by
        if archive_approved_by is not None:
            household.archive_approved_by = archive_approved_by
        household.save(update_fields=[
            'household_head_resident',
            'status',
            'is_archived',
            'archive_reason',
            'archived_at',
            'archived_by',
            'archive_approved_by',
        ])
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


def find_household_by_address(house_block_lot_no, street_purok_sitio_subd, barangay, city_municipality, lock=False):
    """Find an existing household matching the normalized 4-part address (active/non-archived first)."""
    hbl = (house_block_lot_no or '').strip()
    street = (street_purok_sitio_subd or '').strip()
    brgy = (barangay or '').strip()
    city = (city_municipality or '').strip()
    if not (hbl and street and brgy and city):
        return None
    qs = Household.objects.filter(
        house_block_lot_no__iexact=hbl,
        street_purok_sitio_subd__iexact=street,
        barangay__iexact=brgy,
        city_municipality__iexact=city,
    ).order_by('is_archived', 'id')
    if lock:
        qs = qs.select_for_update()
    matches = list(qs)
    # Prefer an active (non-archived, non-inactive) household if multiple exist
    for hh in matches:
        if not hh.is_archived and hh.status != 'inactive':
            return hh
    return matches[0] if matches else None


def check_duplicate_household_for_address(house_block_lot_no, street_purok_sitio_subd, barangay, city_municipality, for_resident_head=False):
    """
    Validate whether a new household can be created at the given address.
    Returns (error_message, reusable_empty_household).
    """
    existing = find_household_by_address(house_block_lot_no, street_purok_sitio_subd, barangay, city_municipality)
    if not existing:
        return None, None
    hh_label = existing.household_no or f"HH-{existing.id:04d}"
    if not existing.is_archived and existing.status != 'inactive':
        if for_resident_head:
            return f"A household ({hh_label}) already exists at this address. Add this resident as a member instead.", None
        return f"An active household ({hh_label}) already exists at this address. Update the existing household instead.", None
    if existing.members.filter(is_archived=False).exists():
        return f"An archived or inactive household ({hh_label}) already exists at this address. Restore or update it instead.", None
    return None, existing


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
            household.is_archived = True
            household.save(update_fields=['household_head_resident', 'status', 'is_archived'])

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
        household.is_archived = True
        household.save(update_fields=['household_head_resident', 'status', 'is_archived'])

def format_document_type_label(doc_type):
    if not doc_type:
        return ''
    known = dict(Document.DOC_TYPES) if hasattr(Document, 'DOC_TYPES') else {}
    if doc_type in known:
        return known[doc_type]
    minor_words = {'of', 'for', 'and', 'to', 'in', 'the'}
    words = str(doc_type).replace('_', ' ').strip().split()
    return ' '.join(
        w.lower() if (i > 0 and w.lower() in minor_words) else w.capitalize()
        for i, w in enumerate(words)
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
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err

        pending_requests = (ResidentChangeRequest.objects.filter(status='pending').count()
                            + HouseholdChangeRequest.objects.filter(status='pending').count())
        total_residents = Resident.objects.filter(is_archived=False).count()
        active_household_ids = Household.objects.filter(
            is_archived=False, members__is_archived=False,
        ).exclude(status='inactive').values_list('id', flat=True).distinct()
        active_household_count = active_household_ids.count()
        linked_resident_count = HouseholdMember.objects.filter(
            household_id__in=active_household_ids, resident__is_archived=False,
        ).values('resident_id').distinct().count()
        average_household_members = round(linked_resident_count / active_household_count, 1) if active_household_count else 0
        
        # Calculate Age Distribution
        from datetime import date
        from .models import Document
        from django.db.models import Count, Q
        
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

        # Only confirmed issued documents count in analytics.
        active_docs_qs = Document.objects.filter(status='completed')
        top_docs_qs = active_docs_qs.values('document_type').annotate(count=Count('id')).order_by('-count')[:5]
        top_documents = [
            {
                'document_type': item['document_type'],
                'label': format_document_type_label(item['document_type']),
                'count': item['count'],
            }
            for item in top_docs_qs
        ]

        # Calculate Top Purposes
        purposes_qs = active_docs_qs.exclude(purpose__exact='').exclude(purpose__isnull=True).values('purpose').annotate(count=Count('id')).order_by('-count')
        document_purposes = list(purposes_qs)

        # Scope dashboard activity to the signed-in role.
        recent_logs = (
            AuditLog.objects.select_related('actor')
            .exclude(action__iexact='LOGIN')
            .exclude(action__iexact='LOGOUT')
            .exclude(action__iexact='USER LOGIN')
            .exclude(action__iexact='USER LOGOUT')
        )
        if current_user.role == 'admin':
            recent_logs = recent_logs.filter(actor=current_user)
        recent_logs = recent_logs.order_by('-created_at')[:10]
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
                'timestamp': item.created_at.isoformat() if item.created_at else None,
            })
        
        return Response({
            'success': True,
            'stats': {
                'residents': total_residents,
                'documents': Document.objects.filter(status='completed').count(),
                'households': active_household_count,
                'average_household_members': average_household_members,
                'pending_requests': pending_requests,
                'demographics': {
                    'on_school': Resident.objects.filter(is_archived=False, employment_status='Student').count(),
                    'out_of_school': Resident.objects.filter(is_archived=False, employment_status='Out of School').count(),
                    'senior': Resident.objects.filter(is_archived=False, sector='Senior Citizen').count(),
                    'pwd': Resident.objects.filter(is_archived=False, sector='PWD').count(),
                    'solo_parent': Resident.objects.filter(is_archived=False, sector='Single Parent').count(),
                    'housewife': Resident.objects.filter(is_archived=False).filter(
                        Q(employment_status='Housewife') | Q(sector='Housewife')
                    ).count(),
                    'indigent': Resident.objects.filter(is_archived=False, is_indigent=True).count(),
                },
                'age_distribution': age_distribution,
                'top_documents': top_documents,
                'document_purposes': document_purposes,
                'recent_activities': recent_activities,
            }
        }, status=status.HTTP_200_OK)


def _compute_login_cooldown_seconds(failed_count):
    """Progressive cooldown: 30s at 3+ fails, 5m (300s) at 5+ fails, 15m (900s) at 10+ fails."""
    if failed_count >= 10:
        return 900
    if failed_count >= 5:
        return 300
    if failed_count >= 3:
        return 30
    return 0


class LoginView(APIView):
    """User login API endpoint with progressive brute-force cooldown and generic error messages."""
    permission_classes = [AllowAny]
    
    def post(self, request):
        serializer = UserLoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({
                'success': False,
                'message': 'Invalid username or password',
            }, status=status.HTTP_400_BAD_REQUEST)

        username = (serializer.validated_data.get('username') or '').strip()
        password = serializer.validated_data.get('password')
        username_norm = username.lower() or '__empty__'
        client_ip = get_client_ip(request) or '127.0.0.1'
        now = timezone.now()

        with transaction.atomic():
            attempt, _ = LoginAttempt.objects.select_for_update().get_or_create(
                username=username_norm,
                ip_address=client_ip,
                defaults={'failed_count': 0, 'locked_until': None},
            )
            ip_attempt, _ = LoginAttempt.objects.select_for_update().get_or_create(
                username='__ip__',
                ip_address=client_ip,
                defaults={'failed_count': 0, 'locked_until': None},
            )

            active_lock = None
            for tracker in (attempt, ip_attempt):
                if tracker.locked_until and tracker.locked_until > now:
                    if active_lock is None or tracker.locked_until > active_lock:
                        active_lock = tracker.locked_until

            if active_lock:
                retry_after = max(1, math.ceil((active_lock - now).total_seconds()))
                log_audit_event(
                    action='LOGIN LOCKOUT',
                    category='security',
                    actor_name=username or 'Unknown',
                    actor_role='Unknown',
                    request=request,
                    target_name=username or 'Unknown',
                    status='failed',
                    reason=f'Login blocked by active cooldown ({retry_after}s remaining)',
                    details={'attempted_username': username, 'retry_after': retry_after},
                )
                return Response({
                    'success': False,
                    'message': f'Too many failed login attempts. Please wait {retry_after} seconds before trying again.',
                    'retry_after': retry_after,
                }, status=status.HTTP_429_TOO_MANY_REQUESTS)

            user = authenticate(username=username, password=password)
            if user is not None and user.is_active:
                attempt.failed_count = 0
                attempt.locked_until = None
                attempt.save(update_fields=['failed_count', 'locked_until', 'updated_at'])
                ip_attempt.failed_count = 0
                ip_attempt.locked_until = None
                ip_attempt.save(update_fields=['failed_count', 'locked_until', 'updated_at'])

                user.last_login = now
                user.save(update_fields=['last_login'])

                token = issue_access_token(user)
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
                    'access_token': token,
                    'expires_in': get_access_token_ttl(),
                    'idle_timeout_seconds': get_idle_timeout_seconds(),
                    'user': user_data,
                }, status=status.HTTP_200_OK)

            # Django authentication rejects inactive accounts. Disclose their status only
            # after the supplied password has been verified, never their internal reason.
            inactive_user = User.objects.filter(username__iexact=username, is_active=False).first()
            verified_inactive = bool(inactive_user and inactive_user.check_password(password))
            if verified_inactive:
                user = inactive_user

            # Keep the same failed-attempt accounting and cooldown for blocked logins.
            attempt.failed_count += 1
            ip_attempt.failed_count += 1
            user_cooldown = _compute_login_cooldown_seconds(attempt.failed_count)
            ip_cooldown = _compute_login_cooldown_seconds(ip_attempt.failed_count // 2)
            cooldown = max(user_cooldown, ip_cooldown)

            if user_cooldown > 0 and (attempt.failed_count in (3, 5) or attempt.failed_count >= 10):
                attempt.locked_until = now + datetime.timedelta(seconds=user_cooldown)
            attempt.save(update_fields=['failed_count', 'locked_until', 'updated_at'])

            if ip_cooldown > 0 and ((ip_attempt.failed_count // 2) in (3, 5) or (ip_attempt.failed_count // 2) >= 10):
                ip_attempt.locked_until = now + datetime.timedelta(seconds=ip_cooldown)
            ip_attempt.save(update_fields=['failed_count', 'locked_until', 'updated_at'])

            internal_reason = 'Account is deactivated' if verified_inactive else 'Invalid username or password'
            log_audit_event(
                action='FAILED LOGIN',
                category='security',
                actor=user if user is not None else None,
                actor_name=username or 'Unknown',
                actor_role=user.role if user is not None else 'Unknown',
                request=request,
                target_name=username or 'Unknown',
                status='failed',
                reason=internal_reason,
                details={'attempted_username': username, 'failed_count': attempt.failed_count},
            )

            effective_lock = None
            for tracker in (attempt, ip_attempt):
                if tracker.locked_until and tracker.locked_until > now:
                    if effective_lock is None or tracker.locked_until > effective_lock:
                        effective_lock = tracker.locked_until

            if effective_lock:
                retry_after = max(1, math.ceil((effective_lock - now).total_seconds()))
                log_audit_event(
                    action='LOGIN LOCKOUT',
                    category='security',
                    actor=user if user is not None else None,
                    actor_name=username or 'Unknown',
                    actor_role=user.role if user is not None else 'Unknown',
                    request=request,
                    target_name=username or 'Unknown',
                    status='failed',
                    reason=f'Progressive lockout triggered after {attempt.failed_count} failed attempts ({retry_after}s cooldown)',
                    details={'attempted_username': username, 'failed_count': attempt.failed_count, 'retry_after': retry_after},
                )
                return Response({
                    'success': False,
                    'message': f'Too many failed login attempts. Please wait {retry_after} seconds before trying again.',
                    'retry_after': retry_after,
                }, status=status.HTTP_429_TOO_MANY_REQUESTS)

            return Response({
                'success': False,
                'message': ('This account is deactivated. Please contact your Super Admin.'
                            if verified_inactive else 'Invalid username or password'),
            }, status=status.HTTP_401_UNAUTHORIZED)


class LogoutView(APIView):
    """Record user logout (manual or idle auto-logout) to AuditLog."""
    permission_classes = [AllowAny]

    def post(self, request):
        current_user = get_current_user_from_request(request)
        reason = (request.data.get('reason') or 'User signed out').strip()
        if current_user:
            log_audit_event(
                action='USER LOGOUT',
                category='security',
                actor=current_user,
                request=request,
                target_name=current_user.username,
                reason=reason,
                details={'username': current_user.username, 'role': current_user.role, 'reason': reason},
            )
        return Response({'success': True, 'message': 'Logged out successfully'}, status=status.HTTP_200_OK)


class TokenRefreshView(APIView):
    """Issue a fresh short-lived access token for an actively interacting authenticated session."""
    permission_classes = [AllowAny]

    def post(self, request):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        return Response({
            'success': True,
            'access_token': issue_access_token(current_user),
            'expires_in': get_access_token_ttl(),
            'idle_timeout_seconds': get_idle_timeout_seconds(),
        }, status=status.HTTP_200_OK)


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
    """Create new user — restricted strictly to Super Admin."""
    permission_classes = [AllowAny]
    
    def post(self, request):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        data = request.data
        username = (data.get('username') or '').strip()
        if not username:
            return Response({'success': False, 'message': 'Username is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Check if user already exists
        if User.objects.filter(username__iexact=username).exists():
            return Response({
                'success': False,
                'message': 'Username already exists'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Create new user
        try:
            role = data.get('role', 'admin')
            if role not in ('admin', 'super_admin'):
                return Response({'success': False, 'message': 'Invalid role specified'}, status=status.HTTP_400_BAD_REQUEST)
            import secrets
            temporary_password = secrets.token_urlsafe(18)

            user = User.objects.create_user(
                username=username,
                email=data.get('email', ''),
                password=temporary_password,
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
                'message': 'Account created. Give the temporary password to the account holder privately.',
                'temporary_password': temporary_password,
                'user': user_data
            }, status=status.HTTP_201_CREATED)
        
        except Exception as e:
            return Response({
                'success': False,
                'message': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)


class AdminAccountsView(APIView):
    """Get all admin and super admin accounts — restricted strictly to Super Admin."""
    permission_classes = [AllowAny]
    
    def get(self, request):
        _, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        try:
            # Fetch only admin and super_admin accounts
            admin_users = User.objects.filter(
                role__in=['admin', 'super_admin']
            ).order_by('-date_joined')
            
            accounts = []
            for user in admin_users:
                deactivation = (AuditLog.objects.filter(action='DEACTIVATE ACCOUNT', target_id=str(user.id))
                                .order_by('-id').first()) if not user.is_active else None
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
                    'deactivation_reason': deactivation.reason if deactivation else None,
                    'requires_password_change': user.requires_password_change,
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
    """Update user account details — restricted strictly to Super Admin."""
    permission_classes = [AllowAny]

    def put(self, request, pk):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({
                'success': False,
                'message': 'User not found'
            }, status=status.HTTP_404_NOT_FOUND)

        data = request.data
        requested_role = data.get('role', user.role)
        if requested_role not in ('admin', 'super_admin'):
            return Response({'success': False, 'message': 'Invalid role specified'}, status=status.HTTP_400_BAD_REQUEST)
        if user.id == current_user.id and requested_role != 'super_admin':
            other_super = User.objects.filter(role='super_admin', is_active=True).exclude(pk=user.id).exists()
            if not other_super:
                return Response({'success': False, 'message': 'Cannot demote the last active Super Admin'}, status=status.HTTP_400_BAD_REQUEST)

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
    """Deactivate or activate a user account (toggle) — restricted strictly to Super Admin."""
    permission_classes = [AllowAny]

    def post(self, request, pk):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({
                'success': False,
                'message': 'User not found'
            }, status=status.HTTP_404_NOT_FOUND)

        if user.id == current_user.id:
            log_audit_event(
                action='ACCOUNT STATUS CHANGE DENIED',
                category='security',
                actor=current_user,
                request=request,
                target_name=user.username,
                target_id=str(user.id),
                status='failed',
                reason='Attempted self-deactivation blocked',
                details={'requested_action': 'deactivate', 'reason': 'Super Admin cannot deactivate own account'},
            )
            return Response({
                'success': False,
                'message': 'You cannot deactivate your own active Super Admin account'
            }, status=status.HTTP_400_BAD_REQUEST)

        reason = (request.data.get('reason') or '').strip()
        if not reason:
            return Response({'success': False, 'message': 'Enter a reason for this account status change.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if len(reason) > 500:
            return Response({'success': False, 'message': 'Reason must be 500 characters or less.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if not current_user.check_password(request.data.get('current_password') or ''):
            log_audit_event(
                action='ACCOUNT STATUS CHANGE DENIED', category='security', actor=current_user,
                request=request, target_name=user.username, target_id=str(user.id),
                details={'requested_action': 'activate' if not user.is_active else 'deactivate',
                         'reason': 'Super Admin password confirmation failed'},
            )
            return Response({'success': False, 'message': 'Your current password is incorrect.'},
                            status=status.HTTP_400_BAD_REQUEST)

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
            reason=reason,
            details={'username': user.username, 'is_active': user.is_active, 'reason': reason}
        )

        action = 'activated' if user.is_active else 'deactivated'
        return Response({
            'success': True,
            'message': f'Account {action} successfully',
            'is_active': user.is_active
        }, status=status.HTTP_200_OK)


class UserResetPasswordView(APIView):
    """Reset a user's password — restricted strictly to Super Admin."""
    permission_classes = [AllowAny]

    def post(self, request, pk):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        if not current_user.check_password(request.data.get('current_password') or ''):
            log_audit_event(
                action='PASSWORD RESET DENIED', category='security', actor=current_user,
                request=request, target_id=str(pk),
                details={'reason': 'Super Admin password confirmation failed'},
            )
            return Response({'success': False, 'message': 'Your current password is incorrect.'},
                            status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({
                'success': False,
                'message': 'User not found'
            }, status=status.HTTP_404_NOT_FOUND)

        import secrets
        temporary_password = secrets.token_urlsafe(18)
        user.set_password(temporary_password)
        user.requires_password_change = True
        user.save()

        log_audit_event(
            action='RESET PASSWORD',
            category='account',
            actor=current_user,
            request=request,
            target_name=f"{user.first_name} {user.last_name}".strip() or user.username,
            target_id=str(user.id),
            details={'username': user.username, 'requires_password_change': True,
                     'temporary_password_replaced': True}
        )

        resp_data = {
            'success': True,
            'message': 'Temporary password generated. Share it privately with the account holder.',
            'temporary_password': temporary_password,
        }
        if user.id == current_user.id:
            resp_data['access_token'] = issue_access_token(current_user)
        return Response(resp_data, status=status.HTTP_200_OK)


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

        if not current_user.check_password(request.data.get('current_password') or ''):
            return Response({'success': False, 'message': 'Current password is incorrect.'}, status=status.HTTP_400_BAD_REQUEST)

        data = request.data

        original_data = {
            'first_name': current_user.first_name or '',
            'middle_name': current_user.middle_name or '',
            'last_name': current_user.last_name or '',
            'email': current_user.email or '',
            'birth_date': str(current_user.birth_date) if current_user.birth_date else '',
            'profile_picture_url': current_user.profile_picture_url or '',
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
            'profile_picture_url': current_user.profile_picture_url or '',
        }

        changed_fields = [key for key in original_data if original_data[key] != resulting_data[key]]
        if changed_fields:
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
                'changed_fields': changed_fields,
                'original_data': {key: '[image changed]' if key == 'profile_picture_url' else original_data[key] for key in changed_fields},
                'resulting_data': {key: '[image changed]' if key == 'profile_picture_url' else resulting_data[key] for key in changed_fields},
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

        if not current_user.requires_password_change:
            if not current_user.check_password(request.data.get('current_password') or ''):
                return Response({'success': False, 'message': 'Current password is incorrect.'}, status=status.HTTP_400_BAD_REQUEST)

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

        completing_setup = current_user.requires_password_change
        current_user.set_password(new_password)
        current_user.requires_password_change = False
        current_user.save()

        log_audit_event(
            action='ACCOUNT SETUP COMPLETED' if completing_setup else 'PASSWORD CHANGE',
            category='security',
            actor=current_user,
            request=request,
            target_name=current_user.username,
            details={'username': current_user.username}
        )

        return Response({
            'success': True,
            'message': 'Password reset successfully',
            'access_token': issue_access_token(current_user),
        }, status=status.HTTP_200_OK)

def validate_sector_id_input(data):
    info = data.get('sector_id')
    if info is None:
        return None
    if not isinstance(info, dict) or not isinstance(info.get('has_id'), bool):
        return 'Choose whether an issued sector ID is available'
    if not info['has_id']:
        return None
    if data.get('sector') not in ('PWD', 'Single Parent'):
        return 'Issued ID details require a PWD or Solo Parent sector'
    from datetime import date
    try:
        issued = date.fromisoformat(str(info.get('issued_on')))
        expires = date.fromisoformat(str(info.get('expires_on'))) if info.get('expires_on') else None
    except (ValueError, TypeError):
        return 'Enter valid issue and expiry dates for the ID'
    if issued > date.today():
        return 'ID issue date cannot be in the future'
    if info.get('lifetime'):
        if data.get('sector') != 'PWD' or expires:
            return 'Only a PWD ID can be marked as lifetime, without an expiry date'
    elif not expires or expires <= issued:
        return 'Enter the expiry date printed on the ID after its issue date'
    return None


def save_sector_id(resident, data):
    info = data.get('sector_id')
    if info is None:
        return
    kind = data.get('sector')
    if kind not in ('PWD', 'Single Parent'):
        return
    if not info['has_id']:
        ResidentSectorId.objects.filter(resident=resident, kind=kind).delete()
        return
    ResidentSectorId.objects.update_or_create(
        resident=resident, kind=kind,
        defaults={
            'issued_on': info['issued_on'],
            'expires_on': None if info.get('lifetime') else info['expires_on'],
            'lifetime': bool(info.get('lifetime')),
        },
    )


def validate_resident_household_input(data):
    required = {
        'first_name': 'First name', 'last_name': 'Last name',
        'birth_date': 'Date of birth', 'gender': 'Sex',
        'civil_status': 'Civil status', 'employment_status': 'Current activity',
        'house_block_lot_no': 'House/Block/Lot No.',
        'street_purok_sitio_subd': 'Street/Purok/Sitio',
        'barangay': 'Barangay', 'city_municipality': 'City/Municipality',
        'household_role': 'Household role',
    }
    for field, label in required.items():
        if not str(data.get(field) or '').strip():
            return f'{label} is required'
    role = data.get('household_role')
    sector_error = validate_sector_id_input(data)
    if sector_error:
        return sector_error
    from datetime import date
    try:
        if date.fromisoformat(str(data['birth_date'])) > date.today():
            return 'Date of birth cannot be in the future'
    except (ValueError, TypeError):
        return 'Enter a valid date of birth'
    if not isinstance(data.get('educational_attainment'), list) or len(data['educational_attainment']) != 1:
        return 'Choose one highest completed education level'
    if role not in ('head', 'member'):
        return 'Choose a valid household role'
    if role == 'member':
        if not str(data.get('relationship_to_head') or '').strip():
            return 'Relationship to household head is required'
        try:
            household = Household.objects.get(pk=int(data.get('household_id')), is_archived=False)
        except (TypeError, ValueError, Household.DoesNotExist):
            return 'Select an existing household for a member'
        if household.status == 'inactive':
            return 'Selected household is inactive'
        if not household.household_head_resident_id:
            return 'Selected household needs a head before adding members'
        for field in ('house_block_lot_no', 'street_purok_sitio_subd', 'barangay', 'city_municipality'):
            if str(data.get(field) or '').strip().casefold() != str(getattr(household, field) or '').strip().casefold():
                return 'Resident address must match the selected household'
    else:
        if data.get('tenure_type') not in ('owned', 'rent'):
            return 'Housing tenure is required'
        dup_error, _ = check_duplicate_household_for_address(
            data.get('house_block_lot_no'),
            data.get('street_purok_sitio_subd'),
            data.get('barangay'),
            data.get('city_municipality'),
            for_resident_head=True,
        )
        if dup_error:
            return dup_error
    return None


def attach_new_resident_to_household(resident, data, actor):
    if data['household_role'] == 'member':
        household = Household.objects.select_for_update().get(pk=int(data['household_id']), is_archived=False)
        HouseholdMember.objects.create(
            household=household, resident=resident,
            relationship=data['relationship_to_head'].strip(),
        )
        return household

    hbl = data['house_block_lot_no'].strip()
    street = data['street_purok_sitio_subd'].strip()
    brgy = data['barangay'].strip()
    city = data['city_municipality'].strip()
    resolved_address = data.get('address') or build_compound_address(hbl, street, brgy, city)

    existing = find_household_by_address(hbl, street, brgy, city, lock=True)
    if existing and (existing.is_archived or existing.status == 'inactive') and not existing.members.filter(is_archived=False).exists():
        existing.household_head = actor
        existing.household_head_resident = resident
        existing.house_block_lot_no = hbl
        existing.street_purok_sitio_subd = street
        existing.barangay = brgy
        existing.city_municipality = city
        existing.address = resolved_address
        existing.tenure_type = data['tenure_type']
        existing.status = 'active'
        existing.is_archived = False
        existing.save()
        HouseholdMember.objects.update_or_create(
            household=existing,
            resident=resident,
            defaults={'relationship': 'Head of the Family'},
        )
        return existing

    household = Household.objects.create(
        household_head=actor,
        household_head_resident=resident,
        house_block_lot_no=hbl,
        street_purok_sitio_subd=street,
        barangay=brgy,
        city_municipality=city,
        address=resolved_address,
        tenure_type=data['tenure_type'],
    )
    HouseholdMember.objects.create(household=household, resident=resident, relationship='Head of the Family')
    return household


class ResidentSpreadsheetPreviewView(APIView):
    """Read the first XLSX worksheet for staff preview; never saves residents."""
    permission_classes = [AllowAny]

    def post(self, request):
        _, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        upload = request.FILES.get('file')
        if not upload or not upload.name.lower().endswith('.xlsx') or upload.size > 5 * 1024 * 1024:
            return Response({'success': False, 'message': 'Choose an .xlsx file smaller than 5 MB.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            with zipfile.ZipFile(upload) as workbook:
                worksheet_files = [name for name in workbook.namelist() if re.fullmatch(r'xl/worksheets/sheet\d+\.xml', name)]
                if not worksheet_files:
                    raise ValueError('No worksheet found.')
                worksheet_files.sort(key=lambda name: int(re.search(r'sheet(\d+)\.xml', name).group(1)))
                worksheet_file = worksheet_files[0]
                shared_file = 'xl/sharedStrings.xml'
                if workbook.getinfo(worksheet_file).file_size > 8 * 1024 * 1024 or (shared_file in workbook.namelist() and workbook.getinfo(shared_file).file_size > 8 * 1024 * 1024):
                    raise ValueError('Spreadsheet is too large.')
                namespace = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
                shared = []
                if shared_file in workbook.namelist():
                    shared_root = ET.fromstring(workbook.read(shared_file))
                    shared = [''.join(node.text or '' for node in item.findall('.//s:t', namespace)) for item in shared_root.findall('s:si', namespace)]
                root = ET.fromstring(workbook.read(worksheet_file))
                rows = []
                for row in root.findall('s:sheetData/s:row', namespace):
                    row_number = int(row.get('r') or len(rows) + 1)
                    if row_number > 5000 or len(rows) >= 1200:
                        break
                    cells = {}
                    for element in row.findall('s:c', namespace)[:60]:
                        match = re.match(r'([A-Z]+)', element.get('r') or '')
                        if not match:
                            continue
                        column = 0
                        for char in match.group(1):
                            column = column * 26 + ord(char) - 64
                        if column > 60:
                            continue
                        kind = element.get('t')
                        value = element.findtext('s:v', default='', namespaces=namespace)
                        if kind == 's':
                            value = shared[int(value)]
                        elif kind == 'inlineStr':
                            value = ''.join(node.text or '' for node in element.findall('.//s:t', namespace))
                        cells[column] = str(value).strip()
                    rows.append((row_number, cells))
                header = next(((number, cells) for number, cells in rows if
                               any(value.strip().casefold() in ('surname', 'last name') for value in cells.values()) and
                               any(value.strip().casefold() in ('given', 'given name', 'first name') for value in cells.values())), None)
                if not header:
                    raise ValueError('The sheet needs Surname and Given Name column headings.')
                header_number, header_cells = header
                max_column = min(max(header_cells, default=0), 60)
                headers = [header_cells.get(index, '') for index in range(1, max_column + 1)]
                data_rows = [[cells.get(index, '') for index in range(1, max_column + 1)]
                             for number, cells in rows if number > header_number and any(cells.values())]
                row_numbers = [number for number, cells in rows if number > header_number and any(cells.values())]
                return Response({'success': True, 'headers': headers, 'dataRows': data_rows,
                                 'rowNumbers': row_numbers})
        except (zipfile.BadZipFile, ET.ParseError, ValueError, IndexError, KeyError, TypeError):
            return Response({'success': False, 'message': 'Could not read the spreadsheet. Check its headings and save it as .xlsx.'}, status=status.HTTP_400_BAD_REQUEST)


class ResidentSpreadsheetExportView(APIView):
    """Export RBI-style resident data in a real spreadsheet with saved column widths."""
    permission_classes = [AllowAny]

    COLUMNS = {
        'house_block_lot_no': ('ADDRESS', [('House #', 14)]),
        'street_purok_sitio_subd': ('', [('Street Name', 30)]),
        'last_name': ('NAME', [('Surname', 22)]),
        'first_name': ('', [('Given', 22)]),
        'middle_name': ('', [('Middle', 20)]),
        'age': ('', [('Age', 9)]),
        'civil_status': ('Marital Status', [('Married/Single/Widowed', 24)]),
        'birth_date': ('BIRTHDAY', [('Day', 9), ('M', 9), ('Year', 11)]),
        'gender': ('GENDER', [('M/F', 16)]),
        'is_head': ('STATUS', [('Head of the Family', 20)]),
        'is_housewife': ('', [('Housewife', 16)]),
        'on_school': ('', [('on School', 16)]),
        'out_of_school': ('', [('out of School', 18)]),
        'is_senior': ('', [('Senior', 12)]),
        'is_pwd': ('', [('PWD', 10)]),
        'is_solo_parent': ('', [('Solo Parent', 16)]),
        'employment_status': ('EMPLOYMENT', [('Employment Status', 24)]),
        'educational_attainment': ('EDUCATION', [('Educational Attainment', 30)]),
        'is_indigent': ('', [('Indigent', 18)]),
        'household_group': ('HOUSEHOLD', [('Household Group Code', 30)]),
        'tenure_type': ('', [('Housing Tenure', 22)]),
        'relationship_to_head': ('', [('Relationship to Head', 30)]),
    }

    EDUCATION_LEVELS = (
        'No Formal Schooling', 'Elementary Level', 'Elementary Graduate',
        'Junior High School Level', 'Junior High School Graduate',
        'Senior High School Level', 'Senior High School Graduate',
        'Vocational/Technical', 'College Level', 'College Graduate',
        "Master's Degree Level", "Master's Degree Graduate",
        'Doctorate Degree Level', 'Doctorate Degree Graduate',
        'Not Applicable (Young Child)',
    )

    def post(self, request):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        template = request.data.get('template') is True
        # Age and school/housewife marks are derived from birth date or employment;
        # keep them in the export options, but reduce duplicate entry in the template.
        fields = [key for key in self.COLUMNS if key not in ('age', 'is_housewife', 'on_school', 'out_of_school')] if template else request.data.get('fields')
        ids = [] if template else request.data.get('resident_ids')
        if (not isinstance(fields, list) or not fields or len(fields) != len(set(fields))
                or any(field not in self.COLUMNS for field in fields)):
            return Response({'success': False, 'message': 'Choose valid export fields.'}, status=status.HTTP_400_BAD_REQUEST)
        if not isinstance(ids, list) or (not ids and not template) or len(ids) > 5000 or any(type(pk) is not int for pk in ids):
            return Response({'success': False, 'message': 'Choose resident records to export.'}, status=status.HTTP_400_BAD_REQUEST)
        residents_by_id = {resident.id: resident for resident in Resident.objects.filter(pk__in=ids, is_archived=False)}
        if len(residents_by_id) != len(set(ids)):
            return Response({'success': False, 'message': 'Some selected residents are no longer available. Refresh and try again.'}, status=status.HTTP_400_BAD_REQUEST)
        residents = [residents_by_id[pk] for pk in dict.fromkeys(ids)]
        head_ids = set(Household.objects.filter(is_archived=False).exclude(status='inactive').values_list('household_head_resident_id', flat=True))
        memberships = {member.resident_id: member for member in HouseholdMember.objects.filter(
            resident_id__in=ids, household__is_archived=False).select_related('household')}

        def letter(number):
            result = ''
            while number:
                number, remainder = divmod(number - 1, 26)
                result = chr(65 + remainder) + result
            return result

        def cell(column, row, value, style=0):
            safe = ''.join(char for char in str(value if value is not None else '') if ord(char) >= 32 or char in '\t\n\r')
            return f'<c r="{letter(column)}{row}" s="{style}" t="inlineStr"><is><t>{xml_escape(safe)}</t></is></c>'

        specs = [(key, sublabel, width, self.COLUMNS[key][0] if index == 0 else '')
                 for key in fields for index, (sublabel, width) in enumerate(self.COLUMNS[key][1])]
        width_count = len(specs)
        rows = [f'<row r="1" ht="30" customHeight="1">{cell(1, 1, "BARANGAY STO. NIÑO", 1)}</row>',
                f'<row r="2" ht="26" customHeight="1">{cell(1, 2, "DATABASE / PROFILING", 1)}</row>',
                f'<row r="4" ht="24" customHeight="1">{"".join(cell(i, 4, spec[3], 2) for i, spec in enumerate(specs, 1))}</row>',
                f'<row r="5" ht="42" customHeight="1">{"".join(cell(i, 5, spec[1], 2) for i, spec in enumerate(specs, 1))}</row>']
        today = timezone.localdate()
        for row_number, resident in enumerate(residents, 6):
            age = (today.year - resident.birth_date.year - ((today.month, today.day) < (resident.birth_date.month, resident.birth_date.day))) if resident.birth_date else ''
            values = {
                'house_block_lot_no': [resident.house_block_lot_no or ''],
                'street_purok_sitio_subd': [resident.street_purok_sitio_subd or ''],
                'last_name': [resident.last_name], 'first_name': [resident.first_name],
                'middle_name': [resident.middle_name or ''], 'age': [age],
                'civil_status': [resident.civil_status],
                'birth_date': [resident.birth_date.day, resident.birth_date.month, resident.birth_date.year] if resident.birth_date else ['', '', ''],
                'gender': ['M' if resident.gender == 'Male' else 'F' if resident.gender == 'Female' else ''],
                'is_head': ['✓' if resident.id in head_ids else ''],
                'is_housewife': ['✓' if resident.employment_status == 'Housewife' else ''],
                'on_school': ['✓' if resident.employment_status == 'Student' else ''],
                'out_of_school': ['✓' if resident.employment_status == 'Out of School' else ''],
                'is_senior': ['✓' if resident.sector == 'Senior Citizen' else ''],
                'is_pwd': ['✓' if resident.sector == 'PWD' else ''],
                'is_solo_parent': ['✓' if resident.sector == 'Single Parent' else ''],
                'employment_status': [resident.employment_status or ''],
                'educational_attainment': [(resident.educational_attainment or [''])[0]],
                'household_group': [memberships[resident.id].household.household_no or '' if resident.id in memberships else ''],
                'tenure_type': [memberships[resident.id].household.tenure_type.title() if resident.id in memberships and resident.id in head_ids else ''],
                'relationship_to_head': [memberships[resident.id].relationship or '' if resident.id in memberships and resident.id not in head_ids else ''],
                'is_indigent': ['✓' if resident.is_indigent else ''],
            }
            cells = [cell(index, row_number, value, 3) for index, value in enumerate((value for key in fields for value in values[key]), 1)]
            rows.append(f'<row r="{row_number}" ht="24" customHeight="1">{"".join(cells)}</row>')
        widths = ''.join(f'<col min="{index}" max="{index}" width="{spec[2]}" customWidth="1"/>' for index, spec in enumerate(specs, 1))
        last = letter(width_count)
        group_ranges = []
        column = 1
        while column <= width_count:
            label = specs[column - 1][3]
            if label not in ('ADDRESS', 'NAME', 'BIRTHDAY', 'STATUS', 'HOUSEHOLD'):
                column += 1
                continue
            end = column
            while end < width_count and not specs[end][3]:
                end += 1
            if end > column:
                group_ranges.append(f'<mergeCell ref="{letter(column)}4:{letter(end)}4"/>')
            column = end + 1
        merges = [f'<mergeCell ref="A1:{last}1"/>', f'<mergeCell ref="A2:{last}2"/>', *group_ranges]
        education_column = next((letter(index) for index, spec in enumerate(specs, 1) if spec[0] == 'educational_attainment'), None)
        tenure_column = next((letter(index) for index, spec in enumerate(specs, 1) if spec[0] == 'tenure_type'), None)
        validations = []
        if template and education_column:
            validations.append(f'<dataValidation type="list" allowBlank="1" showErrorMessage="1" error="Choose an education level from the list." sqref="{education_column}6:{education_column}1205"><formula1>EducationLevels</formula1></dataValidation>')
        if template and tenure_column:
            validations.append(f'<dataValidation type="list" allowBlank="1" showErrorMessage="1" error="Choose Owned or Rent." sqref="{tenure_column}6:{tenure_column}1205"><formula1>"Owned,Rent"</formula1></dataValidation>')
        validation_xml = f'<dataValidations count="{len(validations)}">{"".join(validations)}</dataValidations>' if validations else ''
        sheet = (f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                 f'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                 f'<cols>{widths}</cols><sheetData>{"".join(rows)}</sheetData>'
                 f'<mergeCells count="{len(merges)}">{"".join(merges)}</mergeCells>'
                 f'{validation_xml}'
                 f'</worksheet>')
        styles = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
                  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor rgb="FFFFFFFF"/></patternFill></fill></fills>'
                  '<borders count="2"><border/><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/></border></borders>'
                  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
                  '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
                  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center"/></xf>'
                  '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
                  '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>'
                  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
                  '</cellXfs></styleSheet>')
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, 'w', zipfile.ZIP_DEFLATED) as book:
            book.writestr('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' + ('<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' if template else '') + ('<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' if template else '') + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>')
            book.writestr('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
            book.writestr('xl/workbook.xml', '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Residents" sheetId="1" r:id="rId1"/>' + ('<sheet name="Instructions" sheetId="3" r:id="rId4"/><sheet name="Example" sheetId="4" r:id="rId5"/>' if template else '') + ('<sheet name="Education Levels" sheetId="2" state="hidden" r:id="rId3"/>' if template else '') + '</sheets>' + (f'<definedNames><definedName name="EducationLevels">\'Education Levels\'!$A$1:$A${len(self.EDUCATION_LEVELS)}</definedName></definedNames>' if template else '') + '</workbook>')
            book.writestr('xl/_rels/workbook.xml.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + ('<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' if template else '') + ('<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/>' if template else '') + '</Relationships>')
            book.writestr('xl/styles.xml', styles)
            book.writestr('xl/worksheets/sheet1.xml', sheet)
            if template:
                choices = ''.join(f'<row r="{index}">{cell(1, index, value)}</row>' for index, value in enumerate(self.EDUCATION_LEVELS, 1))
                book.writestr('xl/worksheets/sheet2.xml', f'<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>{choices}</sheetData></worksheet>')
                # Each tuple is a short instruction row; the middle item is rendered bold.
                instructions = (
                    ('START', 'Fill the Residents sheet', ' from row 6. CSV or XLSX only. The Example sheet is for reference.', 50),
                    ('REQUIRED', 'Fill every required field:', '\nHouse #, Street Name, Surname, Given, Day / M / Year, M/F, civil status, employment and education.', 75),
                    ('HOUSEHOLDS', 'Household Group Code = one household.', '', 215),
                    ('MARKS & DATES', 'X, 1, Yes or ✓ = Yes. Blank = No.', '\nDay / M / Year: 12 / 4 / 1985 (numbers or numeric text). Group Code: numbers, letters, or both (e.g., 12345 or FAMILY-A); it is only for this upload. Indigent is optional.', 100),
                    ('CIVIL STATUS', 'Choose one:', '\n' + '  •  '.join(('Single', 'Married', 'Widow/er', 'Separated', 'Widowed', 'Divorced')), 75),
                    ('EMPLOYMENT', 'Choose one:', '\n' + '  •  '.join(('Student', 'Out of School', 'Employed', 'Unemployed', 'Housewife', 'Retired', 'Unable to work', 'Not applicable (young child)')), 100),
                    ('EDUCATION', 'Choose one listed level:', '\n' + '\n'.join('  •  '.join(self.EDUCATION_LEVELS[i:i + 3]) for i in range(0, len(self.EDUCATION_LEVELS), 3)) + '\nCapitalization is corrected during import.', 185),
                    ('REVIEW', 'Review before confirming.', '\nGroup Codes are temporary; the system assigns official Household Numbers. Cancel saves nothing.', 75),
                )
                def guide_detail(row, emphasized, remainder):
                    def run(value, bold=False):
                        safe = xml_escape(value).replace('\n', '&#10;')
                        return f'<r>{"<rPr><b/></rPr>" if bold else ""}<t xml:space="preserve">{safe}</t></r>'
                    if row == 3:
                        parts = (
                            (emphasized + '\n', True),
                            ('Main Household: ', True),
                            ('Amihan (head) and Bayani (spouse) share code 12345 in their own rows.\n', False),
                            ('Separate Household (same address): ', True),
                            ('Hiraya (head) and Alon (son) share code 23456. Use a different code because they are a separate household, even though their address matches.\n', False),
                            ('Mark one head per group.\n', True),
                            ('Head: ', True), ('Owned or Rent.\n', False),
                            ('Members: ', True), ('enter their relationship to the head.', False),
                        )
                        return f'<c r="B{row}" s="4" t="inlineStr"><is>{"".join(run(value, bold) for value, bold in parts)}</is></c>'
                    return f'<c r="B{row}" s="4" t="inlineStr"><is>{run(emphasized, True)}{run(remainder)}</is></c>'

                guide_rows = ''.join(f'<row r="{index}" ht="{height}" customHeight="1">{cell(1, index, label, 1)}{guide_detail(index, emphasized, remainder)}</row>' for index, (label, emphasized, remainder, height) in enumerate(instructions, 1))
                book.writestr('xl/worksheets/sheet3.xml', '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="22" customWidth="1"/><col min="2" max="2" width="96" customWidth="1"/></cols><sheetData>' + guide_rows + '</sheetData></worksheet>')
                examples = (
                    {'house_block_lot_no': '12', 'street_purok_sitio_subd': 'Mabini Street', 'last_name': 'Luntian', 'first_name': 'Amihan', 'civil_status': 'Married', 'birth_date': ('12', '4', '1985'), 'gender': 'F', 'is_head': 'X', 'employment_status': 'Employed', 'educational_attainment': 'College Graduate', 'household_group': '12345', 'tenure_type': 'Owned'},
                    {'house_block_lot_no': '12', 'street_purok_sitio_subd': 'Mabini Street', 'last_name': 'Luntian', 'first_name': 'Bayani', 'civil_status': 'Married', 'birth_date': ('19', '8', '1982'), 'gender': 'M', 'employment_status': 'Employed', 'educational_attainment': 'College Graduate', 'household_group': '12345', 'relationship_to_head': 'Spouse'},
                    {'house_block_lot_no': '12', 'street_purok_sitio_subd': 'Mabini Street', 'last_name': 'Dalisay', 'first_name': 'Hiraya', 'civil_status': 'Single', 'birth_date': ('3', '11', '1990'), 'gender': 'F', 'is_head': 'X', 'employment_status': 'Housewife', 'educational_attainment': 'Senior High School Graduate', 'household_group': '23456', 'tenure_type': 'Rent'},
                    {'house_block_lot_no': '12', 'street_purok_sitio_subd': 'Mabini Street', 'last_name': 'Dalisay', 'first_name': 'Alon', 'civil_status': 'Single', 'birth_date': ('15', '6', '2013'), 'gender': 'M', 'employment_status': 'Student', 'educational_attainment': 'Elementary Level', 'household_group': '23456', 'relationship_to_head': 'Son'},
                )
                example_rows = ['<row r="1">' + ''.join(cell(index, 1, spec[1], 2) for index, spec in enumerate(specs, 1)) + '</row>']
                for row_number, example in enumerate(examples, 2):
                    values = []
                    for key in fields:
                        value = example.get(key, ('', '', '') if key == 'birth_date' else '')
                        values.extend(value if isinstance(value, tuple) else (value,))
                    example_rows.append(f'<row r="{row_number}">' + ''.join(cell(index, row_number, value, 3) for index, value in enumerate(values, 1)) + '</row>')
                book.writestr('xl/worksheets/sheet4.xml', '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>' + widths + '</cols><sheetData>' + ''.join(example_rows) + '</sheetData></worksheet>')
        log_audit_event(action='DOWNLOAD RESIDENT IMPORT TEMPLATE' if template else 'EXPORT RESIDENT DATA', category='security', actor=current_user, request=request,
                        target_name='Resident Population Database', details={'file_type': 'XLSX', 'total_records': len(residents), 'exported_fields': fields})
        response = HttpResponse(buffer.getvalue(), content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        response['Content-Disposition'] = f'attachment; filename="{"resident_import_template" if template else "residents_export_" + today.isoformat()}.xlsx"'
        return response


class ResidentBulkImportView(APIView):
    """Super Admin reviewed CSV import; imports never alter households or existing residents."""
    permission_classes = [AllowAny]

    def post(self, request):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        reason = str(request.data.get('import_reason') or '').strip()
        if len(reason) < 10 or len(reason) > 500:
            return Response({'success': False, 'message': 'Enter an import reason or source (10 to 500 characters).'}, status=400)
        if not current_user.check_password(request.data.get('current_password') or ''):
            return Response({'success': False, 'message': 'Current password is incorrect.'}, status=400)
        rows = request.data.get('rows')
        if not isinstance(rows, list) or not rows or len(rows) > 1000:
            return Response({'success': False, 'message': 'Choose a CSV with 1 to 1,000 resident rows.'}, status=status.HTTP_400_BAD_REQUEST)

        required = ('first_name', 'last_name', 'birth_date', 'gender', 'civil_status',
                    'employment_status', 'educational_attainment', 'house_block_lot_no', 'street_purok_sitio_subd')
        results = []
        seen = set()
        for index, item in enumerate(rows, start=1):
            row_number = item.get('row_number', index + 1) if isinstance(item, dict) else index + 1
            data = item.get('data') if isinstance(item, dict) else None
            if not isinstance(data, dict):
                results.append({'row_number': row_number, 'status': 'failed', 'reason': 'Invalid row format.'})
                continue
            payload = {key: (str(data.get(key) or '').strip() if key != 'educational_attainment' else data.get(key)) for key in required}
            missing = [key.replace('_', ' ').title() for key in required if not payload[key]]
            if missing:
                results.append({'row_number': row_number, 'status': 'failed', 'reason': f"Missing: {', '.join(missing)}"})
                continue
            try:
                birth = datetime.date.fromisoformat(payload['birth_date'])
                if birth > timezone.localdate():
                    raise ValueError()
            except (TypeError, ValueError):
                results.append({'row_number': row_number, 'status': 'failed', 'reason': 'Enter a valid birth date (YYYY-MM-DD).'})
                continue
            if payload['gender'] not in ('Male', 'Female') or payload['civil_status'] not in dict(Resident._meta.get_field('civil_status').choices):
                results.append({'row_number': row_number, 'status': 'failed', 'reason': 'Choose a valid sex and civil status.'})
                continue
            education = payload['educational_attainment']
            if not isinstance(education, list) or len(education) != 1 or not str(education[0]).strip():
                results.append({'row_number': row_number, 'status': 'failed', 'reason': 'Choose one highest completed education level.'})
                continue
            if (str(data.get('barangay') or 'Sto. Niño').strip().casefold() != 'sto. niño'):
                results.append({'row_number': row_number, 'status': 'failed', 'reason': 'Barangay must be Sto. Niño.'})
                continue
            identity = (payload['first_name'].casefold(), payload['last_name'].casefold(), birth)
            if identity in seen or Resident.objects.filter(first_name__iexact=payload['first_name'], last_name__iexact=payload['last_name'], birth_date=birth, is_archived=False).exists():
                results.append({'row_number': row_number, 'status': 'skipped', 'reason': 'Possible duplicate: same name and birth date. Review the existing resident.'})
                continue
            seen.add(identity)
            payload['barangay'] = 'Sto. Niño'
            payload['city_municipality'] = str(data.get('city_municipality') or 'Quezon City').strip()
            payload['address'] = build_compound_address(payload['house_block_lot_no'], payload['street_purok_sitio_subd'], payload['barangay'], payload['city_municipality'])
            payload['middle_name'] = str(data.get('middle_name') or '').strip()
            payload['sector'] = str(data.get('sector') or 'N/A').strip()
            payload['is_indigent'] = data.get('is_indigent') is True
            serializer = ResidentSerializer(data=payload)
            if not serializer.is_valid():
                results.append({'row_number': row_number, 'status': 'failed', 'reason': str(serializer.errors)})
                continue
            try:
                with transaction.atomic():
                    resident = serializer.save()
                    log_audit_event(action='IMPORT RESIDENT', category='resident', actor=current_user, request=request,
                                    target_name=f"{resident.first_name} {resident.last_name}", target_id=resident.resident_no,
                                    details={'row_number': row_number, 'resident_id': resident.id, 'household_linked': False})
                results.append({'row_number': row_number, 'status': 'added', 'resident_no': resident.resident_no})
            except Exception:
                results.append({'row_number': row_number, 'status': 'failed', 'reason': 'Could not save this row.'})
        counts = {key: sum(row['status'] == key for row in results) for key in ('added', 'skipped', 'failed')}
        log_audit_event(action='IMPORT RESIDENT DATA', category='resident', actor=current_user, request=request,
                        target_name='Resident CSV Import', reason=reason,
                        details={'counts': counts, 'total_rows': len(rows), 'import_reason': reason})
        return Response({'success': True, 'counts': counts, 'results': results})


class ResidentHouseholdImportView(APIView):
    """Confirm a reviewed XLSX import as one transaction; group codes are file-local."""
    permission_classes = [AllowAny]

    def post(self, request):
        actor, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        reason = str(request.data.get('import_reason') or '').strip()
        if len(reason) < 10 or len(reason) > 500:
            return Response({'success': False, 'message': 'Enter an import reason or source (10 to 500 characters).'}, status=400)
        if not actor.check_password(request.data.get('current_password') or ''):
            return Response({'success': False, 'message': 'Current password is incorrect.'}, status=400)
        rows = request.data.get('rows')
        if not isinstance(rows, list) or not 1 <= len(rows) <= 1000:
            return Response({'success': False, 'message': 'Choose 1 to 1,000 reviewed residents.'}, status=status.HTTP_400_BAD_REQUEST)
        if request.data.get('confirmed_review') is not True:
            return Response({'success': False, 'message': 'Review and confirm the proposed households before importing.'}, status=400)

        groups = {}
        prepared = []
        identities = set()
        row_numbers = set()
        required = ('first_name', 'last_name', 'birth_date', 'gender', 'civil_status',
                    'employment_status', 'educational_attainment', 'house_block_lot_no', 'street_purok_sitio_subd')
        for index, item in enumerate(rows, 1):
            data = item.get('data') if isinstance(item, dict) else None
            number = item.get('row_number', index + 5) if isinstance(item, dict) else index + 5
            if not isinstance(number, int) or number in row_numbers:
                return Response({'success': False, 'message': 'Spreadsheet row numbers must be unique.'}, status=400)
            row_numbers.add(number)
            if not isinstance(data, dict):
                return Response({'success': False, 'message': f'Row {number}: Invalid row.'}, status=400)
            group = str(data.get('household_group') or '').strip()
            if not group or len(group) > 80:
                return Response({'success': False, 'message': f'Row {number}: Enter a Household Group (up to 80 characters).'}, status=400)
            payload = {key: data.get(key) for key in required}
            if any(not payload[key] for key in required):
                return Response({'success': False, 'message': f'Row {number}: Complete all required resident fields.'}, status=400)
            try:
                birth = datetime.date.fromisoformat(str(payload['birth_date']))
                if birth > timezone.localdate():
                    raise ValueError()
            except (ValueError, TypeError):
                return Response({'success': False, 'message': f'Row {number}: Invalid birth date.'}, status=400)
            education = payload['educational_attainment']
            if isinstance(education, list) and len(education) == 1:
                payload['educational_attainment'] = [next((choice for choice in ResidentSpreadsheetExportView.EDUCATION_LEVELS
                    if choice.casefold() == str(education[0]).strip().casefold()), str(education[0]).strip())]
            if not isinstance(education, list) or len(education) != 1 or payload['educational_attainment'][0] not in ResidentSpreadsheetExportView.EDUCATION_LEVELS:
                return Response({'success': False, 'message': f'Row {number}: Choose one listed education level.'}, status=400)
            for key, choices in (('gender', ('Male', 'Female')),
                                 ('civil_status', tuple(value for value, _ in Resident._meta.get_field('civil_status').choices)),
                                 ('employment_status', ('Student', 'Out of School', 'Employed', 'Unemployed', 'Housewife', 'Retired', 'Unable to work', 'Not applicable (young child)'))):
                entered = str(payload[key]).strip()
                payload[key] = next((choice for choice in choices if choice.casefold() == entered.casefold()), entered)
            if str(payload['gender']).casefold() in ('m', 'f'):
                payload['gender'] = {'m': 'Male', 'f': 'Female'}[payload['gender'].casefold()]
            identity = (str(payload['first_name']).strip().casefold(), str(payload['last_name']).strip().casefold(), birth)
            if identity in identities or Resident.objects.filter(first_name__iexact=str(payload['first_name']).strip(),
                    last_name__iexact=str(payload['last_name']).strip(), birth_date=birth, is_archived=False).exists():
                return Response({'success': False, 'message': f'Row {number}: Possible duplicate resident. Review before importing.'}, status=409)
            identities.add(identity)
            head = data.get('is_head') is True
            tenure = str(data.get('tenure_type') or '').strip().lower()
            relationship = str(data.get('relationship_to_head') or '').strip()
            if head and tenure not in ('owned', 'rent'):
                return Response({'success': False, 'message': f'Row {number}: Choose Owned or Rent for the head.'}, status=400)
            if not head and (not relationship or len(relationship) > 120):
                return Response({'success': False, 'message': f'Row {number}: Enter the relationship to the head.'}, status=400)
            payload.update({
                'first_name': str(payload['first_name']).strip().title(), 'last_name': str(payload['last_name']).strip().title(),
                'middle_name': str(data.get('middle_name') or '').strip().title(),
                'house_block_lot_no': str(payload['house_block_lot_no']).strip(),
                'street_purok_sitio_subd': str(payload['street_purok_sitio_subd']).strip().title(),
                'barangay': 'Sto. Niño', 'city_municipality': 'Quezon City',
                'sector': str(data.get('sector') or 'N/A').strip(), 'is_indigent': data.get('is_indigent') is True,
            })
            payload['address'] = build_compound_address(payload['house_block_lot_no'], payload['street_purok_sitio_subd'],
                                                        payload['barangay'], payload['city_municipality'])
            serializer = ResidentSerializer(data=payload)
            if not serializer.is_valid():
                return Response({'success': False, 'message': f'Row {number}: Invalid resident details.', 'errors': serializer.errors}, status=400)
            entry = {'number': number, 'payload': payload, 'group': group, 'head': head,
                     'tenure': tenure, 'relationship': relationship}
            prepared.append(entry)
            groups.setdefault(group.casefold(), []).append(entry)

        for entries in groups.values():
            heads = [entry for entry in entries if entry['head']]
            if len(heads) != 1:
                return Response({'success': False, 'message': f'Group {entries[0]["group"]}: Mark exactly one head.'}, status=400)
            addresses = {(entry['payload']['house_block_lot_no'].casefold(),
                          entry['payload']['street_purok_sitio_subd'].casefold()) for entry in entries}
            if len(addresses) != 1:
                return Response({'success': False, 'message': f'Group {entries[0]["group"]}: Member addresses do not match.'}, status=400)

        try:
            with transaction.atomic():
                created = {}
                for entry in prepared:
                    created[entry['number']] = ResidentSerializer(data=entry['payload'])
                    created[entry['number']].is_valid(raise_exception=True)
                    created[entry['number']] = created[entry['number']].save()
                for entries in groups.values():
                    head_entry = next(entry for entry in entries if entry['head'])
                    head = created[head_entry['number']]
                    household = Household.objects.create(
                        household_head=actor, household_head_resident=head,
                        house_block_lot_no=head.house_block_lot_no,
                        street_purok_sitio_subd=head.street_purok_sitio_subd,
                        barangay=head.barangay, city_municipality=head.city_municipality,
                        address=head.address, tenure_type=head_entry['tenure'],
                    )
                    for entry in entries:
                        resident = created[entry['number']]
                        HouseholdMember.objects.create(household=household, resident=resident,
                            relationship='Head of the Family' if entry['head'] else entry['relationship'])
                    log_audit_event(action='IMPORT HOUSEHOLD', category='household', actor=actor, request=request,
                        target_name=household.household_no, target_id=str(household.id),
                        reason=reason, details={'group': head_entry['group'], 'resident_ids': [created[e['number']].id for e in entries]})
                log_audit_event(action='IMPORT RESIDENT DATA', category='resident', actor=actor, request=request,
                    target_name='Resident XLSX Import', reason=reason,
                    details={'residents': len(prepared), 'households': len(groups), 'import_reason': reason})
        except Exception:
            return Response({'success': False, 'message': 'Import could not be saved. No residents or households were added.'}, status=400)
        return Response({'success': True, 'counts': {'added': len(prepared), 'households': len(groups), 'skipped': 0, 'failed': 0}, 'results': []})


class ResidentListCreateView(APIView):
    permission_classes = [AllowAny]
    
    def get(self, request):
        _, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        residents = Resident.objects.filter(is_archived=False).order_by('-created_at')
        serializer = ResidentSerializer(residents, many=True)
        return Response({
            'success': True,
            'residents': serializer.data
        }, status=status.HTTP_200_OK)
        
    def post(self, request):
        current_user = get_current_user_from_request(request)
        if not current_user:
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)
        validation_error = validate_resident_household_input(request.data)
        if validation_error:
            return Response({'success': False, 'message': validation_error}, status=status.HTTP_400_BAD_REQUEST)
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

        with transaction.atomic():
            resident = serializer.save()
            attach_new_resident_to_household(resident, request.data, current_user)
            save_sector_id(resident, request.data)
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


class UnlinkedResidentsView(APIView):
    """Explicit review queue; address similarity never assigns a household."""
    permission_classes = [AllowAny]

    def get(self, request):
        _, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        residents = Resident.objects.filter(is_archived=False).exclude(
            householdmember__household__is_archived=False,
            householdmember__household__status='active',
        ).exclude(
            headed_households__is_archived=False,
            headed_households__status='active',
        ).distinct().order_by('last_name', 'first_name', 'id')
        return Response({'success': True, 'residents': [
            {'id': r.id, 'resident_no': r.resident_no,
             'name': f"{r.first_name} {r.middle_name or ''} {r.last_name}".replace('  ', ' ').strip(),
             'address': r.address or build_compound_address(r.house_block_lot_no, r.street_purok_sitio_subd, r.barangay, r.city_municipality)}
            for r in residents
        ]})

    @transaction.atomic
    def post(self, request):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        try:
            resident = Resident.objects.select_for_update().get(pk=int(request.data.get('resident_id')), is_archived=False)
            household = Household.objects.select_for_update().get(pk=int(request.data.get('household_id')), is_archived=False, status='active')
        except (ValueError, TypeError, Resident.DoesNotExist, Household.DoesNotExist):
            return Response({'success': False, 'message': 'Choose an active resident and household.'}, status=status.HTTP_400_BAD_REQUEST)
        if HouseholdMember.objects.filter(resident=resident, household__is_archived=False, household__status='active').exists() or Household.objects.filter(household_head_resident=resident, is_archived=False, status='active').exists():
            return Response({'success': False, 'message': 'Resident is already linked to an active household.'}, status=status.HTTP_400_BAD_REQUEST)
        if not HouseholdMember.objects.filter(household=household, resident_id=household.household_head_resident_id).exists():
            return Response({'success': False, 'message': 'The selected household has no linked head. Review it before assigning members.'}, status=status.HTTP_400_BAD_REQUEST)
        relationship = (request.data.get('relationship') or '').strip()
        if not relationship or len(relationship) > 120 or relationship.lower() in ('head', 'head of the family'):
            return Response({'success': False, 'message': 'Enter the resident’s relationship to the household head.'}, status=status.HTTP_400_BAD_REQUEST)
        if current_user.role == 'admin':
            reason = (request.data.get('reason') or '').strip()
            if not reason:
                return Response({'success': False, 'message': 'Reason is required for Admin requests.'}, status=status.HTTP_400_BAD_REQUEST)
            if HouseholdChangeRequest.objects.filter(household=household, action='update', status='pending').exists():
                return Response({'success': False, 'message': 'A household update request is already pending.'}, status=status.HTTP_400_BAD_REQUEST)
            existing = list(HouseholdMember.objects.filter(household=household).values('resident_id', 'relationship', 'family_head_id'))
            member_ids = [entry['resident_id'] for entry in existing] + [resident.id]
            relationships = existing + [{'resident_id': resident.id, 'relationship': relationship, 'family_head_id': household.household_head_resident_id}]
            change = HouseholdChangeRequest.objects.create(
                household=household, requested_by=current_user, action='update', reason=reason,
                original_data=HouseholdSerializer(household).data,
                proposed_data={'member_ids': member_ids, 'member_relationships': relationships}, status='pending',
            )
            log_audit_event(action='REQUEST HOUSEHOLD LINK', category='household', actor=current_user, request=request,
                            target_name=f'Household {household.household_no or household.id}', target_id=household.household_no,
                            details={'resident_id': resident.id, 'relationship': relationship, 'request_id': change.id})
            return Response({'success': True, 'message': 'Link request submitted for Super Admin approval.'}, status=status.HTTP_202_ACCEPTED)
        HouseholdMember.objects.create(household=household, resident=resident, relationship=relationship,
                                       family_head_id=household.household_head_resident_id)
        sync_household_address_to_members(household, [resident.id])
        log_audit_event(action='LINK RESIDENT TO HOUSEHOLD', category='household', actor=current_user, request=request,
                        target_name=f'Household {household.household_no or household.id}', target_id=household.household_no,
                        details={'resident_id': resident.id, 'relationship': relationship})
        return Response({'success': True, 'message': 'Resident linked to the household.'})


class HouseholdListCreateView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        _, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        households = list(Household.objects.filter(is_archived=False).select_related(
            'household_head',
            'household_head_resident',
        ).prefetch_related('members').order_by('-created_at'))
        
        # Self-heal / reconcile any orphaned or headless households
        active_households = []
        for h in households:
            if not h.household_head_resident and h.members.filter(is_archived=False).count() == 0 and h.status == 'active':
                h.status = 'inactive'
                h.is_archived = True
                h.save(update_fields=['status', 'is_archived'])
                continue
            elif not h.household_head_resident and h.members.filter(is_archived=False).count() > 0:
                reassign_household_head_if_needed(h)
            active_households.append(h)

        serializer = HouseholdSerializer(active_households, many=True)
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
        family_error = validate_family_heads(parsed_member_ids, member_relationships, head_resident.id)
        if family_error:
            return Response({'success': False, 'message': family_error}, status=status.HTTP_400_BAD_REQUEST)

        dup_error, reusable_hh = check_duplicate_household_for_address(
            house_block_lot_no, street_purok_sitio_subd, barangay, city_municipality
        )
        if dup_error:
            return Response({'success': False, 'message': dup_error}, status=status.HTTP_400_BAD_REQUEST)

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

        with transaction.atomic():
            if reusable_hh:
                household = Household.objects.select_for_update().get(pk=reusable_hh.pk)
                household.household_head = current_user
                household.household_head_resident = head_resident
                household.house_block_lot_no = house_block_lot_no or None
                household.street_purok_sitio_subd = street_purok_sitio_subd or None
                household.barangay = barangay or None
                household.city_municipality = city_municipality or None
                household.purok = purok or None
                household.address = address
                household.tenure_type = tenure_type
                household.status = status_value if status_value in ('active', 'inactive', 'pending') else 'active'
                household.is_archived = household.status == 'inactive'
                household.save()
            else:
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

    def get(self, request, pk):
        _, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        household = self.get_object(pk)
        if not household:
            return Response({'success': False, 'message': 'Household not found'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'success': True, 'household': HouseholdSerializer(household).data}, status=status.HTTP_200_OK)

    def put(self, request, pk):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err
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

        family_error = validate_family_heads(member_ids, member_relationships, head_resident_id or household.household_head_resident_id)
        if family_error:
            return Response({'success': False, 'message': family_error}, status=status.HTTP_400_BAD_REQUEST)

        if tenure_type not in ('owned', 'rent'):
            return Response({'success': False, 'message': 'Tenure type must be owned or rent'}, status=status.HTTP_400_BAD_REQUEST)

        if current_user and current_user.role == 'admin':
            action_type = 'update'
            if status_value == 'inactive' and household.status != 'inactive':
                action_type = 'archive'
            elif member_ids is not None:
                existing_ids = set(household.members.values_list('id', flat=True))
                requested_ids = {int(member_id) for member_id in member_ids}
                action_type = 'remove_member' if existing_ids - requested_ids else 'update'
            
            reason = request.data.get('reason', '')
            if not reason.strip():
                return Response(
                    {'success': False, 'message': 'Reason is required for admin household requests'},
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
                    'member_ids': member_ids,
                    'member_relationships': member_relationships,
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

        original_snapshot = HouseholdSerializer(household).data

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
            if status_value == 'inactive':
                household.is_archived = True
                household.archived_at = timezone.now()
                household.archived_by = current_user
                household.archive_approved_by = None
                put_reason = (request.data.get('reason') or '').strip()
                if put_reason:
                    household.archive_reason = put_reason
            elif status_value == 'active':
                household.is_archived = False
                household.archive_reason = None
                household.archived_at = None
                household.archived_by = None
                household.archive_approved_by = None
        household.save()

        if member_ids is not None:
            sync_household_members(household, member_ids, member_relationships)
        else:
            sync_household_address_to_members(household)
            
        household = self.get_object(pk)

        log_audit_event(
            action='ARCHIVE HOUSEHOLD' if status_value == 'inactive' else 'UPDATE HOUSEHOLD',
            category='household',
            actor=current_user,
            request=request,
            target_name=f"Household {household.household_no or household.id}",
            target_id=household.household_no,
            reason=(request.data.get('reason') or '').strip() or None,
            details={
                'original_data': original_snapshot,
                'resulting_data': HouseholdSerializer(household).data,
            }
        )

        serializer = HouseholdSerializer(household)
        return Response({'success': True, 'message': 'Household updated successfully', 'household': serializer.data}, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        household = self.get_object(pk)
        if not household:
            return Response({'success': False, 'message': 'Household not found'}, status=status.HTTP_404_NOT_FOUND)

        reason = (request.data.get('reason') or '').strip()
        if not reason:
            return Response(
                {'success': False, 'message': 'Reason is required to archive a household'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if current_user and current_user.role == 'admin':
            pending_exists = HouseholdChangeRequest.objects.filter(
                household=household,
                action='archive',
                status='pending'
            ).exists()
            if pending_exists:
                return Response(
                    {'success': False, 'message': 'There is already a pending archive request for this household'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            change_request = HouseholdChangeRequest.objects.create(
                household=household,
                requested_by=current_user,
                action='archive',
                reason=reason,
                original_data=HouseholdSerializer(household).data,
                proposed_data={'status': 'inactive'},
                status='pending',
            )
            return Response(
                {
                    'success': True,
                    'message': 'Archive request submitted for super admin approval',
                    'request_id': change_request.id,
                },
                status=status.HTTP_202_ACCEPTED,
            )

        household.is_archived = True
        household.status = 'inactive'
        household.archive_reason = reason
        household.archived_at = timezone.now()
        household.archived_by = current_user
        household.archive_approved_by = None
        household.save()

        log_audit_event(
            action='ARCHIVE HOUSEHOLD',
            category='household',
            actor=current_user,
            request=request,
            target_name=f"Household {household.household_no or household.id}",
            target_id=household.household_no,
            reason=reason,
            details={'status': 'inactive', 'is_archived': True, 'archive_reason': reason}
        )

        return Response({'success': True, 'message': 'Household archived successfully'}, status=status.HTTP_200_OK)


class ResidentSectorIdView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk):
        if not get_current_user_from_request(request):
            return Response({'success': False, 'message': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)
        try:
            resident = Resident.objects.get(pk=pk)
        except Resident.DoesNotExist:
            return Response({'success': False, 'message': 'Resident not found'}, status=status.HTTP_404_NOT_FOUND)
        card = ResidentSectorId.objects.filter(resident=resident, kind=resident.sector).first()
        return Response({'success': True, 'sector_id': {
            'has_id': bool(card),
            'issued_on': card.issued_on.isoformat() if card else '',
            'expires_on': card.expires_on.isoformat() if card and card.expires_on else '',
            'lifetime': card.lifetime if card else False,
        }})


class ResidentDetailView(APIView):
    permission_classes = [AllowAny]
    
    def get_object(self, pk):
        try:
            return Resident.objects.get(pk=pk)
        except Resident.DoesNotExist:
            return None
            
    def get(self, request, pk):
        _, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        resident = self.get_object(pk)
        if not resident:
            return Response({'success': False, 'message': 'Resident not found'}, status=status.HTTP_404_NOT_FOUND)
        serializer = ResidentSerializer(resident)
        return Response({'success': True, 'resident': serializer.data})
        
    @transaction.atomic
    def put(self, request, pk):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        resident = self.get_object(pk)
        if not resident:
            return Response({'success': False, 'message': 'Resident not found'}, status=status.HTTP_404_NOT_FOUND)

        reason = request.data.get('reason', '')
        sector_error = validate_sector_id_input(request.data)
        if sector_error:
            return Response({'success': False, 'message': sector_error}, status=status.HTTP_400_BAD_REQUEST)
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
            'is_indigent': request.data.get('is_indigent', resident.is_indigent),
        }
        if 'sector_id' in request.data:
            update_data['sector_id'] = request.data['sector_id']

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
            save_sector_id(updated_res, request.data)
            log_audit_event(
                action='UPDATE RESIDENT PROFILE',
                category='resident',
                actor=current_user,
                request=request,
                target_name=f"{updated_res.first_name} {updated_res.last_name}".strip(),
                target_id=updated_res.resident_no,
                reason=reason.strip() or None,
                details={
                    'original_data': original_snapshot,
                    'resulting_data': serialize_resident_snapshot(updated_res)
                }
            )
            return Response({'success': True, 'message': 'Resident updated', 'resident': serializer.data})
        return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        
    def delete(self, request, pk):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        resident = self.get_object(pk)
        if not resident:
            return Response({'success': False, 'message': 'Resident not found'}, status=status.HTTP_404_NOT_FOUND)

        reason = (request.data.get('reason') or '').strip()
        if not reason:
            return Response(
                {'success': False, 'message': 'Reason is required to archive a resident'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if current_user and current_user.role == 'admin':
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
                reason=reason,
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

        original_snapshot = serialize_resident_snapshot(resident)
        resident.is_archived = True
        resident.archive_reason = reason
        resident.archived_at = timezone.now()
        resident.archived_by = current_user
        resident.archive_approved_by = None
        resident.save()

        # Reassign head or archive empty household if resident belonged to one
        affected_households = Household.objects.filter(
            Q(household_head_resident=resident) | Q(members=resident)
        ).distinct()
        res_full_name = f"{resident.first_name} {resident.last_name}".strip()
        for hh in affected_households:
            reassign_household_head_if_needed(
                hh,
                archive_reason=f"Auto-archived because its last active resident ({res_full_name}) was archived. Reason: {reason}",
                archived_by=current_user,
                archive_approved_by=None,
            )

        log_audit_event(
            action='ARCHIVE RESIDENT',
            category='resident',
            actor=current_user,
            request=request,
            target_name=res_full_name,
            target_id=resident.resident_no,
            reason=reason,
            details={'original_data': original_snapshot, 'archive_reason': reason}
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
        if status_filter in ('pending', 'approved', 'declined', 'cancelled'):
            queryset = queryset.filter(status=status_filter)

        if current_user.role == 'admin':
            queryset = queryset.filter(requested_by=current_user)

        serializer = ResidentChangeRequestSerializer(queryset.order_by('-created_at'), many=True)
        return Response({'success': True, 'requests': serializer.data}, status=status.HTTP_200_OK)


class ResidentChangeRequestDecisionView(APIView):
    permission_classes = [AllowAny]

    @transaction.atomic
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
                save_sector_id(resident, change_request.proposed_data or {})
                change_request.resulting_data = serialize_resident_snapshot(resident)
            elif change_request.action == 'create':
                validation_error = validate_resident_household_input(change_request.proposed_data or {})
                if validation_error:
                    return Response({'success': False, 'message': validation_error}, status=status.HTTP_400_BAD_REQUEST)
                serializer = ResidentSerializer(data=change_request.proposed_data or {})
                if not serializer.is_valid():
                    return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
                resident = serializer.save()
                change_request.resident = resident

                attach_new_resident_to_household(resident, change_request.proposed_data, change_request.requested_by)
                save_sector_id(resident, change_request.proposed_data)
                change_request.resulting_data = serialize_resident_snapshot(resident)
            elif change_request.action == 'delete':
                change_request.resulting_data = None
                resident = change_request.resident
                resident.is_archived = True
                resident.archive_reason = (change_request.reason or '').strip()
                resident.archived_at = timezone.now()
                resident.archived_by = change_request.requested_by
                resident.archive_approved_by = current_user
                resident.save()
                affected_households = Household.objects.filter(
                    Q(household_head_resident=resident) | Q(members=resident)
                ).distinct()
                res_full_name = f"{resident.first_name} {resident.last_name}".strip()
                for hh in affected_households:
                    reassign_household_head_if_needed(
                        hh,
                        archive_reason=f"Auto-archived because its last active resident ({res_full_name}) was archived. Reason: {resident.archive_reason}",
                        archived_by=change_request.requested_by,
                        archive_approved_by=current_user,
                    )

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
        change_request.save(update_fields=['resident', 'status', 'decision_reason', 'processed_by', 'processed_at', 'resulting_data', 'updated_at'])

        res_target = (
            f"{change_request.resident.first_name} {change_request.resident.last_name}".strip()
            if change_request.resident
            else f"{(change_request.proposed_data or {}).get('first_name', '')} {(change_request.proposed_data or {}).get('last_name', '')}".strip() or 'Resident Record'
        )
        log_audit_event(
            action='APPROVE RESIDENT REQUEST' if decision == 'approve' else 'DECLINE RESIDENT REQUEST',
            category='resident',
            actor=current_user,
            request=request,
            target_name=res_target,
            target_id=change_request.resident.resident_no if change_request.resident else str(change_request.id),
            status=change_request.status,
            reason=change_request.reason,
            decision_reason=decision_reason,
            details={'change_request_id': change_request.id, 'request_action': change_request.action},
        )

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


class SystemBackupDownloadView(APIView):
    """Super Admin only; password-confirmed backup download, without a restore endpoint."""
    permission_classes = [AllowAny]

    def post(self, request):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        if not current_user.check_password(request.data.get('current_password') or ''):
            log_audit_event(action='BACKUP DOWNLOAD DENIED', category='security', actor=current_user,
                            request=request, target_name='System Backup', details={'reason': 'Password confirmation failed'})
            return Response({'success': False, 'message': 'Current password is incorrect.'},
                            status=status.HTTP_400_BAD_REQUEST)
        try:
            archive, manifest = create_downloadable_backup()
        except Exception:
            log_audit_event(action='BACKUP DOWNLOAD FAILED', category='security', actor=current_user,
                            request=request, target_name='System Backup')
            return Response({'success': False, 'message': 'Could not prepare the backup. Please try again.'},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)
        log_audit_event(action='BACKUP DOWNLOAD STARTED', category='security', actor=current_user,
                        request=request, target_name='System Backup',
                        details={'database_sha256': manifest['database_sha256'],
                                 'database_bytes': manifest['database_bytes'],
                                 'media_included': manifest['media_included']})
        filename = f"barangay_backup_{timezone.localtime().strftime('%Y%m%d_%H%M%S')}.zip"
        return FileResponse(archive, as_attachment=True, filename=filename,
                            content_type='application/zip')


class AuditTrailListView(APIView):
    """Immutable Audit Trails endpoint — read-only for Super Admin; PUT/PATCH/DELETE blocked for all roles."""
    permission_classes = [AllowAny]

    def _immutable_block(self):
        return Response(
            {'success': False, 'message': 'Audit trail records are immutable and cannot be modified or deleted'},
            status=status.HTTP_403_FORBIDDEN,
        )

    def put(self, request, *args, **kwargs):
        return self._immutable_block()

    def patch(self, request, *args, **kwargs):
        return self._immutable_block()

    def delete(self, request, *args, **kwargs):
        return self._immutable_block()

    def get(self, request):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err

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

        # Exclude mirror decision rows already represented by ChangeRequest rows in the merged view
        audit_logs_qs = AuditLog.objects.select_related('actor').exclude(
            action__in=(
                'APPROVE RESIDENT REQUEST',
                'DECLINE RESIDENT REQUEST',
                'APPROVE HOUSEHOLD REQUEST',
                'DECLINE HOUSEHOLD REQUEST',
            )
        )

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
            item_details = item.details if isinstance(item.details, dict) else {}
            effective_reason = item.reason
            if not effective_reason and item.action in ('ISSUE DOCUMENT', 'PREPARE DOCUMENT'):
                effective_reason = item_details.get('purpose')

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
                    'profile_picture_url': '',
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
                'reason': effective_reason,
                'request_reason': effective_reason,
                'decision_reason': item.decision_reason,
                'original_data': item_details.get('original_data'),
                'proposed_data': item_details.get('proposed_data'),
                'resulting_data': item_details.get('resulting_data'),
                'details': item_details,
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
                    'profile_picture_url': '',
                    'role': item.requested_by.role,
                } if item.requested_by else None,
                'processed_by_user': {
                    'id': item.processed_by.id,
                    'username': item.processed_by.username,
                    'first_name': item.processed_by.first_name,
                    'last_name': item.processed_by.last_name,
                    'profile_picture_url': '',
                    'role': item.processed_by.role,
                } if item.processed_by else None,
                'reason': item.reason,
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
                    'profile_picture_url': '',
                    'role': item.requested_by.role,
                } if item.requested_by else None,
                'processed_by_user': {
                    'id': item.processed_by.id,
                    'username': item.processed_by.username,
                    'first_name': item.processed_by.first_name,
                    'last_name': item.processed_by.last_name,
                    'profile_picture_url': '',
                    'role': item.processed_by.role,
                } if item.processed_by else None,
                'reason': item.reason,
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


class AuditTrailDetailView(APIView):
    """Explicitly block PUT, PATCH, and DELETE on individual audit trail identifiers for all roles."""
    permission_classes = [AllowAny]

    def _immutable_block(self):
        return Response(
            {'success': False, 'message': 'Audit trail records are immutable and cannot be modified or deleted'},
            status=status.HTTP_403_FORBIDDEN,
        )

    def put(self, request, pk):
        return self._immutable_block()

    def patch(self, request, pk):
        return self._immutable_block()

    def delete(self, request, pk):
        return self._immutable_block()


class LogExportView(APIView):
    """Log a bulk PII/report export or import event — restricted strictly to Super Admin."""
    permission_classes = [AllowAny]

    ALLOWED_EXPORT_ACTIONS = {
        'EXPORT RESIDENT DATA',
        'IMPORT RESIDENT DATA',
        'EXPORT PDF REPORT',
        'PDF REPORT OUTCOME',
        'EXPORT REPORT DATA',
    }

    def post(self, request):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        raw_action = (request.data.get('action') or 'EXPORT RESIDENT DATA').strip().upper()
        action_name = raw_action if raw_action in self.ALLOWED_EXPORT_ACTIONS else 'EXPORT RESIDENT DATA'
        target_name = (request.data.get('target_name') or 'Resident Population Database').strip()[:200]
        details = request.data.get('details') if isinstance(request.data.get('details'), dict) else {}

        if action_name == 'PDF REPORT OUTCOME':
            outcome = details.get('outcome')
            if outcome not in ('saved_or_printed', 'not_saved'):
                return Response({'success': False, 'message': 'Invalid PDF export outcome'}, status=status.HTTP_400_BAD_REQUEST)
            try:
                original = AuditLog.objects.get(
                    pk=int(details.get('export_log_id')),
                    actor=current_user,
                    action='EXPORT PDF REPORT',
                )
            except (ValueError, TypeError, AuditLog.DoesNotExist):
                return Response({'success': False, 'message': 'Export attempt not found'}, status=status.HTTP_400_BAD_REQUEST)
            if AuditLog.objects.filter(
                actor=current_user,
                action='PDF REPORT OUTCOME',
                target_id=str(original.id),
            ).exists():
                return Response({'success': False, 'message': 'Export outcome already recorded'}, status=status.HTTP_400_BAD_REQUEST)
            target_name = original.target_name
            details = {'outcome': outcome, 'export_log_id': original.id}
        elif action_name == 'EXPORT PDF REPORT':
            details = {
                'file_type': 'PDF',
                'report_style': details.get('report_style') if details.get('report_style') in ('details', 'visuals') else 'details',
                'included_categories': [str(key)[:40] for key in details.get('included_categories', [])[:20]] if isinstance(details.get('included_categories'), list) else [],
                'include_summary': details.get('include_summary') is True,
                'include_document_purposes': details.get('include_document_purposes') is True,
                'document_time_filter': str(details.get('document_time_filter') or 'all_time')[:30],
            }

        log = log_audit_event(
            action=action_name,
            category='security',
            actor=current_user,
            request=request,
            target_name=target_name,
            target_id=str(original.id) if action_name == 'PDF REPORT OUTCOME' else None,
            status=(
                'initiated' if action_name == 'EXPORT PDF REPORT'
                else ('completed' if details['outcome'] == 'saved_or_printed' else 'cancelled')
                if action_name == 'PDF REPORT OUTCOME' else 'completed'
            ),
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
        if status_filter in ('pending', 'approved', 'declined', 'cancelled'):
            queryset = queryset.filter(status=status_filter)

        if current_user.role == 'admin':
            queryset = queryset.filter(requested_by=current_user)

        serializer = HouseholdChangeRequestSerializer(queryset.order_by('-created_at'), many=True)
        return Response({'success': True, 'requests': serializer.data}, status=status.HTTP_200_OK)


class HouseholdChangeRequestDecisionView(APIView):
    permission_classes = [AllowAny]

    @transaction.atomic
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

                dup_error, reusable_hh = check_duplicate_household_for_address(
                    change_request.proposed_data.get('house_block_lot_no'),
                    change_request.proposed_data.get('street_purok_sitio_subd'),
                    change_request.proposed_data.get('barangay'),
                    change_request.proposed_data.get('city_municipality'),
                )
                if dup_error:
                    return Response({'success': False, 'message': dup_error}, status=status.HTTP_400_BAD_REQUEST)

                if reusable_hh:
                    household = Household.objects.select_for_update().get(pk=reusable_hh.pk)
                    household.household_head = change_request.requested_by
                    household.household_head_resident = head_resident
                    household.house_block_lot_no = change_request.proposed_data.get('house_block_lot_no')
                    household.street_purok_sitio_subd = change_request.proposed_data.get('street_purok_sitio_subd')
                    household.barangay = change_request.proposed_data.get('barangay')
                    household.city_municipality = change_request.proposed_data.get('city_municipality')
                    household.purok = change_request.proposed_data.get('purok')
                    household.address = change_request.proposed_data.get('address')
                    household.tenure_type = change_request.proposed_data.get('tenure_type', 'owned')
                    household.status = change_request.proposed_data.get('status', 'active')
                    household.is_archived = household.status == 'inactive'
                    household.save()
                else:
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
                    household.archive_reason = (change_request.reason or '').strip()
                    household.archived_at = timezone.now()
                    household.archived_by = change_request.requested_by
                    household.archive_approved_by = current_user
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
                    proposed = change_request.proposed_data or {}
                    serializer = HouseholdSerializer(household, data=proposed, partial=True)
                    if not serializer.is_valid():
                        return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
                    serializer.save()
                    if proposed.get('household_head_resident_id') is not None:
                        household.household_head_resident_id = proposed['household_head_resident_id']
                        household.save(update_fields=['household_head_resident'])
                    if proposed.get('member_ids') is not None:
                        sync_household_members(household, proposed['member_ids'], proposed.get('member_relationships'))
                    else:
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
        change_request.save(update_fields=['household', 'status', 'decision_reason', 'processed_by', 'processed_at', 'resulting_data', 'updated_at'])

        hh_target = (
            f"Household {change_request.household.household_no or change_request.household.id}"
            if change_request.household
            else 'Household Record'
        )
        log_audit_event(
            action='APPROVE HOUSEHOLD REQUEST' if decision == 'approve' else 'DECLINE HOUSEHOLD REQUEST',
            category='household',
            actor=current_user,
            request=request,
            target_name=hh_target,
            target_id=change_request.household.household_no if change_request.household else str(change_request.id),
            status=change_request.status,
            reason=change_request.reason,
            decision_reason=decision_reason,
            details={'change_request_id': change_request.id, 'request_action': change_request.action},
        )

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
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err

        archived_residents = list(
            Resident.objects.filter(is_archived=True)
            .select_related('archived_by', 'archive_approved_by')
            .prefetch_related('sector_ids')
            .distinct()
            .order_by('-archived_at', '-updated_at')
        )
        archived_households = list(
            Household.objects.filter(is_archived=True)
            .select_related('household_head_resident', 'archived_by', 'archive_approved_by')
            .prefetch_related('members')
            .distinct()
            .order_by('-archived_at', '-updated_at')
        )

        # Lookup household memberships for archived residents
        res_ids = [r.id for r in archived_residents]
        headed_map = {}
        for hh in Household.objects.filter(household_head_resident_id__in=res_ids).select_related('household_head_resident'):
            headed_map[hh.household_head_resident_id] = hh
        membership_map = {}
        for hm in HouseholdMember.objects.filter(resident_id__in=res_ids).select_related('household', 'household__household_head_resident'):
            if hm.resident_id not in membership_map:
                membership_map[hm.resident_id] = hm

        # Fallback lookups from approved change requests / audit logs for older pre-migration archives
        res_req_map = {}
        for req in ResidentChangeRequest.objects.filter(
            resident_id__in=res_ids, action='delete', status='approved'
        ).select_related('requested_by', 'processed_by').order_by('-processed_at', '-created_at'):
            if req.resident_id not in res_req_map:
                res_req_map[req.resident_id] = req

        hh_ids = [h.id for h in archived_households]
        hh_req_map = {}
        for req in HouseholdChangeRequest.objects.filter(
            household_id__in=hh_ids, action='archive', status='approved'
        ).select_related('requested_by', 'processed_by').order_by('-processed_at', '-created_at'):
            if req.household_id not in hh_req_map:
                hh_req_map[req.household_id] = req

        res_nos = [r.resident_no for r in archived_residents if r.resident_no]
        res_audit_map = {}
        for log in AuditLog.objects.filter(
            action='ARCHIVE RESIDENT', target_id__in=res_nos
        ).select_related('actor').order_by('-created_at'):
            if log.target_id not in res_audit_map:
                res_audit_map[log.target_id] = log

        hh_nos = [h.household_no for h in archived_households if h.household_no]
        hh_audit_map = {}
        for log in AuditLog.objects.filter(
            action='ARCHIVE HOUSEHOLD', target_id__in=hh_nos
        ).select_related('actor').order_by('-created_at'):
            if log.target_id not in hh_audit_map:
                hh_audit_map[log.target_id] = log

        residents_data = []
        for r in archived_residents:
            data = ArchivedResidentSerializer(r).data
            req_fallback = res_req_map.get(r.id)
            audit_fallback = res_audit_map.get(r.resident_no)

            archived_by_user = r.archived_by or (req_fallback.requested_by if req_fallback else None) or (audit_fallback.actor if audit_fallback else None)
            approved_by_user = r.archive_approved_by or (req_fallback.processed_by if req_fallback else None)
            reason_val = (r.archive_reason or '').strip()
            if not reason_val and req_fallback and req_fallback.reason:
                reason_val = req_fallback.reason.strip()
            if not reason_val and audit_fallback and audit_fallback.reason:
                reason_val = audit_fallback.reason.strip()
            archived_at_val = (
                r.archived_at
                or (req_fallback.processed_at if req_fallback else None)
                or (audit_fallback.created_at if audit_fallback else None)
                or r.updated_at
            )

            archived_by_info = format_user_summary(archived_by_user)
            if not archived_by_info and audit_fallback and audit_fallback.actor_name:
                archived_by_info = {
                    'id': None,
                    'username': audit_fallback.actor_name,
                    'full_name': audit_fallback.actor_name,
                    'role': audit_fallback.actor_role or '',
                }

            data['archive_reason'] = reason_val
            data['archived_at'] = archived_at_val.isoformat() if archived_at_val else None
            data['archived_by_info'] = archived_by_info
            data['archive_approved_by_info'] = format_user_summary(approved_by_user)

            # Sector ID details (PWD / Solo Parent)
            sector_card = next((c for c in r.sector_ids.all() if c.kind == r.sector), None)
            data['sector_id'] = {
                'has_id': bool(sector_card),
                'issued_on': sector_card.issued_on.isoformat() if sector_card and sector_card.issued_on else '',
                'expires_on': sector_card.expires_on.isoformat() if sector_card and sector_card.expires_on else '',
                'lifetime': sector_card.lifetime if sector_card else False,
            }

            # Household linkage details
            hh_info = None
            if r.id in headed_map:
                hh = headed_map[r.id]
                hh_info = {
                    'household_id': hh.id,
                    'household_no': hh.household_no,
                    'address': hh.address,
                    'tenure_type': hh.tenure_type,
                    'role': 'Head',
                    'relationship_to_head': 'Head of the Family',
                    'household_head_name': f"{r.first_name} {r.last_name}".strip(),
                    'is_archived': hh.is_archived,
                }
            elif r.id in membership_map:
                hm = membership_map[r.id]
                hh = hm.household
                head_res = hh.household_head_resident
                head_name = f"{head_res.first_name} {head_res.last_name}".strip() if head_res else ''
                is_head = (hh.household_head_resident_id == r.id)
                hh_info = {
                    'household_id': hh.id,
                    'household_no': hh.household_no,
                    'address': hh.address,
                    'tenure_type': hh.tenure_type,
                    'role': 'Head' if is_head else 'Member',
                    'relationship_to_head': hm.relationship or ('Head of the Family' if is_head else ''),
                    'household_head_name': head_name,
                    'is_archived': hh.is_archived,
                }
            data['household_info'] = hh_info
            residents_data.append(data)

        households_data = []
        for h in archived_households:
            data = ArchivedHouseholdSerializer(h).data
            req_fallback = hh_req_map.get(h.id)
            audit_fallback = hh_audit_map.get(h.household_no)

            archived_by_user = h.archived_by or (req_fallback.requested_by if req_fallback else None) or (audit_fallback.actor if audit_fallback else None)
            approved_by_user = h.archive_approved_by or (req_fallback.processed_by if req_fallback else None)
            reason_val = (h.archive_reason or '').strip()
            if not reason_val and req_fallback and req_fallback.reason:
                reason_val = req_fallback.reason.strip()
            if not reason_val and audit_fallback and audit_fallback.reason:
                reason_val = audit_fallback.reason.strip()
            archived_at_val = (
                h.archived_at
                or (req_fallback.processed_at if req_fallback else None)
                or (audit_fallback.created_at if audit_fallback else None)
                or h.updated_at
            )

            archived_by_info = format_user_summary(archived_by_user)
            if not archived_by_info and audit_fallback and audit_fallback.actor_name:
                archived_by_info = {
                    'id': None,
                    'username': audit_fallback.actor_name,
                    'full_name': audit_fallback.actor_name,
                    'role': audit_fallback.actor_role or '',
                }

            data['archive_reason'] = reason_val
            data['archived_at'] = archived_at_val.isoformat() if archived_at_val else None
            data['archived_by_info'] = archived_by_info
            data['archive_approved_by_info'] = format_user_summary(approved_by_user)
            households_data.append(data)

        return Response({
            'success': True,
            'residents': residents_data,
            'households': households_data
        }, status=status.HTTP_200_OK)

    def post(self, request):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err

        action_type = request.data.get('type')
        item_id = request.data.get('id')
        reason = (request.data.get('reason') or '').strip()

        if action_type not in ('resident', 'household'):
            return Response({'success': False, 'message': 'Invalid type'}, status=status.HTTP_400_BAD_REQUEST)

        if not reason:
            return Response(
                {'success': False, 'message': f'Reason is required to restore an archived {action_type}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if action_type == 'resident':
            try:
                resident = Resident.objects.get(pk=item_id)
                resident.is_archived = False
                resident.archive_reason = None
                resident.archived_at = None
                resident.archived_by = None
                resident.archive_approved_by = None
                resident.save()

                log_audit_event(
                    action='RESTORE RESIDENT',
                    category='resident',
                    actor=current_user,
                    request=request,
                    target_name=f"{resident.first_name} {resident.last_name}".strip(),
                    target_id=resident.resident_no,
                    reason=reason,
                    details={'resulting_data': serialize_resident_snapshot(resident), 'restore_reason': reason}
                )

                return Response({'success': True, 'message': 'Resident restored successfully'})
            except Resident.DoesNotExist:
                return Response({'success': False, 'message': 'Resident not found'}, status=status.HTTP_404_NOT_FOUND)
        elif action_type == 'household':
            try:
                household = Household.objects.get(pk=item_id)
                head_resident_id = request.data.get('household_head_resident_id')
                member_ids = request.data.get('member_ids')
                member_relationships = request.data.get('member_relationships')

                active_members = list(household.members.filter(is_archived=False).order_by('birth_date', 'id'))
                if not active_members and not head_resident_id:
                    return Response(
                        {'success': False, 'message': 'This household has no active residents. Select a Head of Household (or restore a resident first) to restore it.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )

                with transaction.atomic():
                    if head_resident_id is not None and str(head_resident_id).strip() != '':
                        try:
                            head_resident = Resident.objects.get(pk=int(head_resident_id), is_archived=False)
                        except (ValueError, TypeError, Resident.DoesNotExist):
                            return Response(
                                {'success': False, 'message': 'Selected Head of Household was not found or is archived.'},
                                status=status.HTTP_400_BAD_REQUEST
                            )

                        parsed_member_ids = [head_resident.id]
                        if member_ids is not None:
                            for m_id in member_ids:
                                try:
                                    mid = int(m_id)
                                except (ValueError, TypeError):
                                    continue
                                if mid not in parsed_member_ids:
                                    parsed_member_ids.append(mid)

                        valid_active_ids = set(
                            Resident.objects.filter(id__in=parsed_member_ids, is_archived=False).values_list('id', flat=True)
                        )
                        parsed_member_ids = [mid for mid in parsed_member_ids if mid in valid_active_ids]

                        household.household_head_resident = head_resident
                        household.is_archived = False
                        household.status = 'active'
                        household.archive_reason = None
                        household.archived_at = None
                        household.archived_by = None
                        household.archive_approved_by = None
                        household.save(update_fields=[
                            'household_head_resident', 'is_archived', 'status',
                            'archive_reason', 'archived_at', 'archived_by', 'archive_approved_by'
                        ])
                        sync_household_members(household, parsed_member_ids, member_relationships)
                    else:
                        household.is_archived = False
                        household.status = 'active'
                        household.archive_reason = None
                        household.archived_at = None
                        household.archived_by = None
                        household.archive_approved_by = None
                        household.save(update_fields=[
                            'is_archived', 'status',
                            'archive_reason', 'archived_at', 'archived_by', 'archive_approved_by'
                        ])
                        reassign_household_head_if_needed(household)

                log_audit_event(
                    action='RESTORE HOUSEHOLD',
                    category='household',
                    actor=current_user,
                    request=request,
                    target_name=f"Household {household.household_no or household.id}",
                    target_id=household.household_no,
                    reason=reason,
                    details={'status': 'active', 'household_head_resident_id': household.household_head_resident_id, 'restore_reason': reason}
                )

                return Response({'success': True, 'message': 'Household restored successfully'})
            except Household.DoesNotExist:
                return Response({'success': False, 'message': 'Household not found'}, status=status.HTTP_404_NOT_FOUND)

        return Response({'success': False, 'message': 'Invalid type'}, status=status.HTTP_400_BAD_REQUEST)


class BarangaySettingsView(APIView):
    """API View for getting and updating global Barangay Information."""
    permission_classes = [AllowAny]

    def get(self, request):
        _, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        settings = BarangaySettings.get_settings()
        data = {
            'name': settings.name,
            'description': settings.description,
            'email': settings.email,
            'phone': settings.phone,
            'logo': settings.logo_base64,
            'officials': settings.officials or {},
        }
        return Response({'success': True, 'data': data}, status=status.HTTP_200_OK)

    def put(self, request):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        if not current_user.check_password(request.data.get('current_password') or ''):
            return Response({'success': False, 'message': 'Current password is incorrect.'}, status=status.HTTP_400_BAD_REQUEST)
        
        settings = BarangaySettings.get_settings()
        original_data = {key: getattr(settings, key) for key in ('name', 'description', 'email', 'phone', 'officials')}
        original_logo = settings.logo_base64
        
        settings.name = request.data.get('name', settings.name)
        settings.description = request.data.get('description', settings.description)
        settings.email = request.data.get('email', settings.email)
        settings.phone = request.data.get('phone', settings.phone)
        if 'officials' in request.data:
            submitted = request.data['officials']
            name_keys = {'punong_barangay', 'sk_chairman', 'secretary', 'treasurer', *(f'kagawad_{n}' for n in range(1, 8))}
            allowed = name_keys | {f'{key}_details' for key in name_keys}
            if not isinstance(submitted, dict) or set(submitted) - allowed or any(
                not isinstance(value, str) or len(value.strip()) > (600 if key.endswith('_details') else 120)
                or (key.endswith('_details') and len(value.splitlines()) > 8)
                for key, value in submitted.items()
            ):
                return Response({'success': False, 'message': 'Check official names and assignments (up to 8 lines per official).'}, status=status.HTTP_400_BAD_REQUEST)
            settings.officials = {
                key: value.strip() for key, value in submitted.items()
                if value.strip() or key.endswith('_details')
            }
        
        # update logo if provided
        logo = request.data.get('logo')
        if logo is not None:
            settings.logo_base64 = logo

        changed_fields = [key for key, old in original_data.items() if getattr(settings, key) != old]
        if original_logo != settings.logo_base64:
            changed_fields.append('logo')
        try:
            with transaction.atomic():
                settings.save()
                if changed_fields and not log_audit_event(
                    action='UPDATE BARANGAY SETTINGS',
                    category='settings',
                    actor=current_user,
                    request=request,
                    target_name=settings.name,
                    details={
                        'changed_fields': changed_fields,
                        'original_data': {key: original_data[key] for key in changed_fields if key != 'logo'},
                        'resulting_data': {key: getattr(settings, key) for key in changed_fields if key != 'logo'},
                    },
                ):
                    raise RuntimeError('Barangay settings audit record could not be saved.')
        except RuntimeError:
            return Response({'success': False, 'message': 'Changes were not saved. Please try again.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        data = {
            'name': settings.name,
            'description': settings.description,
            'email': settings.email,
            'phone': settings.phone,
            'logo': settings.logo_base64,
            'officials': settings.officials or {},
        }
        
        return Response({'success': True, 'message': 'Barangay settings updated successfully', 'data': data}, status=status.HTTP_200_OK)


class DocumentLogView(APIView):
    """Issue and log an official barangay document with server-authoritative control number, issuer, and timestamp."""
    permission_classes = [AllowAny]

    def get(self, request):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        qs = Document.objects.select_related('resident', 'issued_by', 'revoked_by').order_by('-issued_at', '-id')
        if current_user.role == 'admin':
            qs = qs.filter(issued_by=current_user)
        return Response({
            'success': True,
            'documents': DocumentSerializer(qs[:200], many=True).data,
        }, status=status.HTTP_200_OK)

    def post(self, request):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err

        resident_id = request.data.get('resident_id') or request.data.get('resident')
        document_type = (request.data.get('document_type') or '').strip()
        purpose = str(request.data.get('purpose') or '').strip()
        custom_recipient_name = (request.data.get('recipient_name') or '').strip()
        custom_address = (request.data.get('address') or '').strip()
        civil_status = (request.data.get('civil_status') or '').strip()
        paper_size = (request.data.get('paper_size') or 'A4').strip()
        raw_age = request.data.get('age')
        try:
            age = int(raw_age) if raw_age not in (None, '') else None
        except (TypeError, ValueError):
            return Response({'success': False, 'message': 'Age must be a number'}, status=status.HTTP_400_BAD_REQUEST)
        if age is not None and not 0 <= age <= 150:
            return Response({'success': False, 'message': 'Age must be between 0 and 150'}, status=status.HTTP_400_BAD_REQUEST)
        if paper_size not in ('A4', 'Short'):
            return Response({'success': False, 'message': 'Invalid paper size'}, status=status.HTTP_400_BAD_REQUEST)
        or_number = (request.data.get('or_number') or '').strip() or None
        amount_paid = (request.data.get('amount_paid') or '').strip() or None

        if not document_type:
            return Response({'success': False, 'message': 'Missing document type'}, status=status.HTTP_400_BAD_REQUEST)
        if not purpose or len(purpose) > 150:
            return Response({'success': False, 'message': 'Enter a purpose (up to 150 characters).'}, status=status.HTTP_400_BAD_REQUEST)

        resident = None
        if resident_id:
            try:
                resident = Resident.objects.get(pk=int(resident_id), is_archived=False)
            except (ValueError, TypeError, Resident.DoesNotExist):
                return Response({'success': False, 'message': 'Selected resident was not found or is archived'}, status=status.HTTP_400_BAD_REQUEST)

        recipient_name = custom_recipient_name or (
            f"{resident.first_name} {resident.last_name}".strip() if resident else 'Walk-in Resident'
        )
        address_value = custom_address or (resident.address if resident else '') or ''
        now = timezone.now()

        # Server-authoritative fields: ignore any client-supplied control_number, issued_by, issued_at, or status
        with transaction.atomic():
            document = Document.objects.create(
                resident=resident,
                recipient_name=recipient_name,
                recipient_address=address_value,
                recipient_civil_status=civil_status or (resident.civil_status if resident else '') or '',
                recipient_age=age,
                paper_size=paper_size,
                document_type=document_type,
                purpose=purpose,
                or_number=or_number,
                amount_paid=amount_paid,
                status='prepared',
                issued_by=current_user,
                issued_at=now,
                completion_date=None,
            )

        doc_type_display = format_document_type_label(document_type)
        issuer_name = f"{current_user.first_name or ''} {current_user.last_name or ''}".strip() or current_user.username

        log_audit_event(
            action='PREPARE DOCUMENT',
            category='document',
            actor=current_user,
            request=request,
            target_name=recipient_name,
            target_id=document.control_number or str(document.id),
            reason=document.purpose,
            details={
                'control_number': document.control_number,
                'document_type': doc_type_display,
                'purpose': document.purpose,
                'recipient_name': recipient_name,
                'resident_no': resident.resident_no if resident else 'N/A (Manual Entry)',
                'address': address_value,
                'issued_by': issuer_name,
                'issued_at': document.issued_at.isoformat(),
                'or_number': or_number or '',
                'amount_paid': amount_paid or '',
            }
        )

        return Response({
            'success': True,
            'message': 'Document prepared for printing; confirm issuance after printing',
            'document_id': document.id,
            'control_number': document.control_number,
            'issued_at': document.issued_at.isoformat(),
            'issued_by_name': issuer_name,
            'issued_by_role': current_user.get_role_display(),
            'document': DocumentSerializer(document).data,
        }, status=status.HTTP_201_CREATED)


class DocumentPreparedEditView(APIView):
    """Save editable print details while a document is still prepared."""
    permission_classes = [AllowAny]

    @transaction.atomic
    def patch(self, request, pk):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        try:
            document = Document.objects.select_for_update().get(pk=pk)
        except Document.DoesNotExist:
            return Response({'success': False, 'message': 'Document not found'}, status=status.HTTP_404_NOT_FOUND)
        if current_user.role != 'super_admin' and document.issued_by_id != current_user.id:
            return Response({'success': False, 'message': 'Only the preparer or a Super Admin may edit this document'}, status=status.HTTP_403_FORBIDDEN)
        if document.status != 'prepared':
            return Response({'success': False, 'message': 'Only prepared documents can be edited'}, status=status.HTTP_400_BAD_REQUEST)

        name = str(request.data.get('recipient_name') or '').strip()
        address = str(request.data.get('address') or '').strip()
        document_type = str(request.data.get('document_type') or '').strip()
        paper_size = str(request.data.get('paper_size') or 'A4').strip()
        raw_age = request.data.get('age')
        try:
            age = int(raw_age) if raw_age not in (None, '') else None
        except (TypeError, ValueError):
            return Response({'success': False, 'message': 'Age must be a number'}, status=status.HTTP_400_BAD_REQUEST)
        if not name or not address:
            return Response({'success': False, 'message': 'Recipient name and address are required'}, status=status.HTTP_400_BAD_REQUEST)
        if not document_type or paper_size not in ('A4', 'Short') or (age is not None and not 0 <= age <= 150):
            return Response({'success': False, 'message': 'Invalid document details'}, status=status.HTTP_400_BAD_REQUEST)
        purpose = str(request.data.get('purpose') or '').strip()
        if not purpose or len(purpose) > 150:
            return Response({'success': False, 'message': 'Enter a purpose (up to 150 characters).'}, status=status.HTTP_400_BAD_REQUEST)

        resident_id = request.data.get('resident_id')
        resident = None
        if resident_id:
            try:
                resident = Resident.objects.get(pk=int(resident_id), is_archived=False)
            except (ValueError, TypeError, Resident.DoesNotExist):
                return Response({'success': False, 'message': 'Selected resident was not found or is archived'}, status=status.HTTP_400_BAD_REQUEST)

        previous_purpose = document.purpose or ''
        document.resident = resident
        document.recipient_name = name
        document.recipient_address = address
        document.recipient_civil_status = str(request.data.get('civil_status') or '').strip()
        document.recipient_age = age
        document.paper_size = paper_size
        document.document_type = document_type
        document.purpose = purpose
        document.or_number = str(request.data.get('or_number') or '').strip() or None
        document.amount_paid = str(request.data.get('amount_paid') or '').strip() or None
        document.save(update_fields=[
            'resident', 'recipient_name', 'recipient_address', 'recipient_civil_status', 'recipient_age',
            'paper_size', 'document_type', 'purpose', 'or_number', 'amount_paid',
        ])
        log_audit_event(
            action='UPDATE PREPARED DOCUMENT', category='document', actor=current_user, request=request,
            target_name=document.recipient_name, target_id=document.control_number or str(document.id),
            details={
                'control_number': document.control_number,
                'document_status': 'prepared',
                'purpose': document.purpose,
                'original_data': {'purpose': previous_purpose} if previous_purpose != purpose else {},
                'resulting_data': {'purpose': purpose} if previous_purpose != purpose else {},
            },
        )
        return Response({'success': True, 'document': DocumentSerializer(document).data})


class DocumentCompleteView(APIView):
    """Complete a prepared document only after staff confirm issuance."""
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request, pk):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        try:
            document = Document.objects.select_for_update().get(pk=pk)
        except Document.DoesNotExist:
            return Response({'success': False, 'message': 'Document not found'}, status=status.HTTP_404_NOT_FOUND)
        if current_user.role != 'super_admin' and document.issued_by_id != current_user.id:
            return Response({'success': False, 'message': 'Only the preparer or a Super Admin can complete this document'}, status=status.HTTP_403_FORBIDDEN)
        if document.status != 'prepared':
            return Response({'success': False, 'message': 'Only prepared documents can be completed'}, status=status.HTTP_400_BAD_REQUEST)
        if not (document.purpose or '').strip():
            return Response({'success': False, 'message': 'Enter a purpose before issuing this document.'}, status=status.HTTP_400_BAD_REQUEST)
        document.status = 'completed'
        document.completion_date = timezone.now()
        document.save(update_fields=['status', 'completion_date'])
        issuer_name = f"{current_user.first_name or ''} {current_user.last_name or ''}".strip() or current_user.username
        log_audit_event(
            action='ISSUE DOCUMENT', category='document', actor=current_user, request=request,
            target_name=document.recipient_name, target_id=document.control_number or str(document.id),
            reason=document.purpose,
            details={
                'control_number': document.control_number,
                'document_type': format_document_type_label(document.document_type),
                'purpose': document.purpose,
                'recipient_name': document.recipient_name,
                'resident_no': document.resident.resident_no if document.resident else 'N/A (Manual Entry)',
                'issued_by': issuer_name,
                'completed_at': document.completion_date.isoformat(),
            },
        )
        return Response({'success': True, 'message': 'Document marked as issued',
                         'document': DocumentSerializer(document).data}, status=status.HTTP_200_OK)


class DocumentPrintOutcomeView(APIView):
    """Record an unsuccessful print/release attempt without counting issuance."""
    permission_classes = [AllowAny]

    def post(self, request, pk):
        current_user, auth_err = require_auth(request)
        if auth_err:
            return auth_err
        try:
            document = Document.objects.get(pk=pk)
        except Document.DoesNotExist:
            return Response({'success': False, 'message': 'Document not found'}, status=status.HTTP_404_NOT_FOUND)
        if current_user.role != 'super_admin' and document.issued_by_id != current_user.id:
            return Response({'success': False, 'message': 'Only the preparer or a Super Admin can report this outcome'}, status=status.HTTP_403_FORBIDDEN)
        if document.status != 'prepared':
            return Response({'success': False, 'message': 'Only prepared documents can remain unissued'}, status=status.HTTP_400_BAD_REQUEST)
        log_audit_event(
            action='DOCUMENT NOT ISSUED', category='document', actor=current_user, request=request,
            target_name=document.recipient_name, target_id=document.control_number or str(document.id),
            reason='Print window closed; staff confirmed document was not issued',
            details={
                'control_number': document.control_number,
                'document_type': format_document_type_label(document.document_type),
                'purpose': document.purpose,
                'recipient_name': document.recipient_name,
                'resident_no': document.resident.resident_no if document.resident else 'N/A (Manual Entry)',
                'document_status': 'prepared',
            },
        )
        return Response({'success': True, 'message': 'Document remains prepared and is not counted as issued'}, status=status.HTTP_200_OK)


class DocumentRevokeView(APIView):
    """Revoke/void an issued document — restricted strictly to Super Admin with required reason."""
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request, pk):
        current_user, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err

        reason = (request.data.get('reason') or '').strip()
        if not reason:
            return Response({'success': False, 'message': 'Reason is required to revoke a document'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            document = Document.objects.select_for_update().select_related('resident').get(pk=pk)
        except Document.DoesNotExist:
            return Response({'success': False, 'message': 'Document not found'}, status=status.HTTP_404_NOT_FOUND)

        if document.status == 'revoked':
            return Response({'success': False, 'message': 'Document is already revoked'}, status=status.HTTP_400_BAD_REQUEST)

        document.status = 'revoked'
        document.revoked_by = current_user
        document.revoked_at = timezone.now()
        document.revoke_reason = reason
        document.save(update_fields=['status', 'revoked_by', 'revoked_at', 'revoke_reason'])

        target_name = document.recipient_name or (str(document.resident) if document.resident else 'Document Record')
        log_audit_event(
            action='REVOKE DOCUMENT',
            category='document',
            actor=current_user,
            request=request,
            target_name=target_name,
            target_id=document.control_number or str(document.id),
            reason=reason,
            details={
                'control_number': document.control_number,
                'document_type': format_document_type_label(document.document_type),
                'revoke_reason': reason,
                'purpose': document.purpose,
            },
        )

        return Response({
            'success': True,
            'message': f'Document {document.control_number or document.id} revoked successfully',
            'document': DocumentSerializer(document).data,
        }, status=status.HTTP_200_OK)


class DocumentStatsView(APIView):
    """Analytics specific to Document Requests with time filtering — restricted to Super Admin."""
    permission_classes = [AllowAny]

    def get(self, request):
        _, auth_err = require_super_admin(request)
        if auth_err:
            return auth_err
        from django.db.models import Count
        from django.db.models.functions import Coalesce

        time_filter = request.query_params.get('time_filter', 'all_time')
        qs = Document.objects.filter(status='completed').annotate(
            effective_date=Coalesce('completion_date', 'request_date', 'issued_at')
        )
        now = timezone.now()
        if time_filter == 'this_month':
            qs = qs.filter(effective_date__year=now.year, effective_date__month=now.month)
        elif time_filter == 'last_month':
            last_month = now.replace(day=1) - datetime.timedelta(days=1)
            qs = qs.filter(effective_date__year=last_month.year, effective_date__month=last_month.month)
        elif time_filter == 'this_year':
            qs = qs.filter(effective_date__year=now.year)
            
        purposes_qs = qs.exclude(purpose__exact='').exclude(purpose__isnull=True).values('purpose').annotate(count=Count('id')).order_by('-count')
        document_purposes = list(purposes_qs)

        types_qs = qs.exclude(document_type__exact='').exclude(document_type__isnull=True).values('document_type').annotate(count=Count('id')).order_by('-count')
        document_types = [
            {
                'document_type': item['document_type'],
                'label': format_document_type_label(item['document_type']),
                'count': item['count'],
            }
            for item in types_qs
        ]
        
        return Response({
            'success': True,
            'stats': {
                'total_documents': qs.filter(status='completed').count(),
                'document_types': document_types,
                'document_purposes': document_purposes,
            }
        }, status=status.HTTP_200_OK)
