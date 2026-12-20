from datetime import timedelta
from django.core.exceptions import PermissionDenied
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from unittest.mock import patch

from .models import (
    AuditLog,
    BarangaySettings,
    Document,
    Household,
    HouseholdChangeRequest,
    HouseholdMember,
    LoginAttempt,
    Resident,
    ResidentChangeRequest,
    ResidentSectorId,
    User,
)
from .views import issue_access_token, get_client_ip, serialize_resident_snapshot, reassign_household_head_if_needed


def auth_header(user):
    return {'HTTP_AUTHORIZATION': f'Bearer {issue_access_token(user)}'}


class AccountResetConfirmationTests(TestCase):
    def setUp(self):
        self.super_admin = User.objects.create_user(username='reset_super', password='super-secret', role='super_admin')
        self.staff = User.objects.create_user(username='reset_staff', password='original-secret', role='admin')
        self.client = APIClient()

    def test_reset_requires_actors_password_without_changing_target_on_failure(self):
        url = f'/api/user/{self.staff.pk}/reset-password/'
        for confirmation in ('', 'wrong-secret'):
            response = self.client.post(url, {'current_password': confirmation, 'new_password': 'new-secret-123'},
                                        format='json', **auth_header(self.super_admin))
            self.assertEqual(response.status_code, 400)
            self.staff.refresh_from_db()
            self.assertTrue(self.staff.check_password('original-secret'))
        self.assertEqual(AuditLog.objects.filter(action='PASSWORD RESET DENIED').count(), 2)

        response = self.client.post(url, {'current_password': 'super-secret', 'new_password': 'new-secret-123'},
                                    format='json', **auth_header(self.super_admin))
        self.assertEqual(response.status_code, 200)
        self.staff.refresh_from_db()
        self.assertFalse(self.staff.check_password('new-secret-123'))
        self.assertTrue(self.staff.check_password(response.data['temporary_password']))
        self.assertTrue(self.staff.requires_password_change)
        self.assertEqual(AuditLog.objects.filter(action='RESET PASSWORD').count(), 1)

    def test_new_account_uses_unique_password_and_setup_change_is_audited(self):
        credentials = []
        for username in ('first_staff', 'second_staff'):
            response = self.client.post('/api/user/create/', {'username': username, 'role': 'admin'},
                                        format='json', **auth_header(self.super_admin))
            self.assertEqual(response.status_code, 201)
            credentials.append(response.data['temporary_password'])
            user = User.objects.get(username=username)
            self.assertTrue(user.check_password(credentials[-1]))
            self.assertTrue(user.requires_password_change)
        self.assertNotEqual(credentials[0], credentials[1])
        self.assertEqual(AuditLog.objects.filter(action='CREATE ACCOUNT').count(), 2)

        user = User.objects.get(username='first_staff')
        change = self.client.post('/api/user/me/reset-password/',
                                  {'current_password': credentials[0], 'new_password': 'new-private-password'},
                                  format='json', **auth_header(user))
        self.assertEqual(change.status_code, 200)
        user.refresh_from_db()
        self.assertFalse(user.requires_password_change)
        self.assertEqual(AuditLog.objects.filter(action='ACCOUNT SETUP COMPLETED').count(), 1)

    def test_deactivation_and_reactivation_require_reason_and_actors_password(self):
        # Super Admin cannot deactivate their own account even with valid reason + password
        self_deactivate = self.client.post(
            f'/api/user/{self.super_admin.pk}/deactivate/',
            {'reason': 'Accidental click on own account', 'current_password': 'super-secret'},
            format='json',
            **auth_header(self.super_admin),
        )
        self.assertEqual(self_deactivate.status_code, 400)
        self.super_admin.refresh_from_db()
        self.assertTrue(self.super_admin.is_active)

        url = f'/api/user/{self.staff.pk}/deactivate/'
        for data in ({}, {'reason': 'Staff reassigned', 'current_password': 'wrong'}):
            response = self.client.post(url, data, format='json', **auth_header(self.super_admin))
            self.assertEqual(response.status_code, 400)
            self.staff.refresh_from_db()
            self.assertTrue(self.staff.is_active)

        response = self.client.post(url, {'reason': 'Staff reassigned', 'current_password': 'super-secret'},
                                    format='json', **auth_header(self.super_admin))
        self.assertEqual(response.status_code, 200)
        self.staff.refresh_from_db()
        self.assertFalse(self.staff.is_active)
        self.assertEqual(AuditLog.objects.get(action='DEACTIVATE ACCOUNT').reason, 'Staff reassigned')

        accounts = self.client.get('/api/accounts/admin/', **auth_header(self.super_admin))
        staff_entry = next(item for item in accounts.data['accounts'] if item['id'] == self.staff.pk)
        self.assertEqual(staff_entry['deactivation_reason'], 'Staff reassigned')

        response = self.client.post(url, {'reason': 'Returned to duty', 'current_password': 'super-secret'},
                                    format='json', **auth_header(self.super_admin))
        self.assertEqual(response.status_code, 200)
        self.staff.refresh_from_db()
        self.assertTrue(self.staff.is_active)
        self.assertEqual(AuditLog.objects.get(action='ACTIVATE ACCOUNT').reason, 'Returned to duty')

    def test_deactivated_login_shows_status_only_for_correct_password(self):
        self.staff.is_active = False
        self.staff.save(update_fields=['is_active'])
        for password, expected in (
            ('wrong-password', 'Invalid username or password'),
            ('original-secret', 'This account is deactivated. Please contact your Super Admin.'),
        ):
            response = self.client.post('/api/login/', {'username': 'reset_staff', 'password': password}, format='json')
            self.assertEqual(response.status_code, 401)
            self.assertEqual(response.data['message'], expected)
            self.assertNotIn('reason', response.data)


class GroupedResidentImportTests(TestCase):
    def setUp(self):
        self.actor = User.objects.create_user(username='import_super', password='secret', role='super_admin')
        self.client = APIClient()

    def row(self, number, group, given, head=False, address='12', tenure='', relationship=''):
        return {'row_number': number, 'data': {
            'first_name': given, 'last_name': 'Reyes', 'birth_date': '1990-01-01',
            'gender': 'Female', 'civil_status': 'Single', 'employment_status': 'Employed',
            'educational_attainment': ['College Graduate'], 'house_block_lot_no': address,
            'street_purok_sitio_subd': 'Mabini St.', 'household_group': group,
            'is_head': head, 'tenure_type': tenure, 'relationship_to_head': relationship,
        }}

    def test_group_codes_keep_same_address_households_separate(self):
        rows = [self.row(6, 'H-001', 'Ana', True, tenure='Owned'),
                self.row(7, 'H-001', 'Marco', relationship='Son'),
                self.row(8, 'H-002', 'Liza', True, tenure='Rent'),
                self.row(9, 'H-002', 'Ben', relationship='Son')]
        result = self.client.post('/api/residents/import/households/', {'rows': rows, 'confirmed_review': True,
            'import_reason': 'Barangay profiling records', 'current_password': 'secret'}, format='json', **auth_header(self.actor))
        self.assertEqual(result.status_code, 200, result.data)
        self.assertEqual(Resident.objects.count(), 4)
        self.assertEqual(Household.objects.count(), 2)
        self.assertEqual(HouseholdMember.objects.count(), 4)
        self.assertEqual(AuditLog.objects.filter(action='IMPORT HOUSEHOLD').count(), 2)
        self.assertEqual(AuditLog.objects.get(action='IMPORT RESIDENT DATA').reason, 'Barangay profiling records')

    def test_invalid_group_saves_nothing(self):
        rows = [self.row(6, 'H-001', 'Ana', True, tenure='Owned'),
                self.row(7, 'H-001', 'Marco', address='13', relationship='Son')]
        result = self.client.post('/api/residents/import/households/', {'rows': rows, 'confirmed_review': True,
            'import_reason': 'Barangay profiling records', 'current_password': 'secret'}, format='json', **auth_header(self.actor))
        self.assertEqual(result.status_code, 400)
        self.assertEqual(Resident.objects.count(), 0)
        self.assertEqual(Household.objects.count(), 0)

    def test_resident_audit_snapshot_includes_household_and_sector_id(self):
        from datetime import date
        resident = Resident.objects.create(first_name='Ana', last_name='Reyes', birth_date=date(1990, 1, 1), sector='PWD')
        household = Household.objects.create(household_head=self.actor, household_head_resident=resident,
            house_block_lot_no='12', street_purok_sitio_subd='Mabini St.', tenure_type='rent')
        HouseholdMember.objects.create(household=household, resident=resident, relationship='Head of the Family')
        ResidentSectorId.objects.create(resident=resident, kind='PWD', issued_on=date(2026, 1, 1),
            expires_on=date(2027, 1, 1))
        snapshot = serialize_resident_snapshot(resident)
        self.assertEqual(snapshot['household_no'], household.household_no)
        self.assertEqual(snapshot['household_role'], 'head')
        self.assertEqual(snapshot['tenure_type'], 'rent')
        self.assertTrue(snapshot['has_issued_sector_id'])
        self.assertEqual(snapshot['sector_id_expires_on'], '2027-01-01')

    def test_archived_head_passes_to_oldest_living_member(self):
        from datetime import date
        head = Resident.objects.create(first_name='Head', last_name='Reyes', birth_date=date(1960, 1, 1))
        deceased = Resident.objects.create(first_name='Former', last_name='Reyes', birth_date=date(1940, 1, 1), life_status='Deceased')
        successor = Resident.objects.create(first_name='Next', last_name='Reyes', birth_date=date(1980, 1, 1))
        household = Household.objects.create(household_head=self.actor, household_head_resident=head)
        for person in (head, deceased, successor):
            HouseholdMember.objects.create(household=household, resident=person, relationship='Member')
        head.is_archived = True
        head.save(update_fields=['is_archived'])
        self.assertEqual(reassign_household_head_if_needed(household), successor)
        household.refresh_from_db()
        self.assertEqual(household.household_head_resident_id, successor.id)

    def test_grouped_import_requires_reason_and_current_password(self):
        rows = [self.row(6, '12345', 'Ana', True, tenure='Owned')]
        url = '/api/residents/import/households/'
        base = {'rows': rows, 'confirmed_review': True}
        self.assertEqual(self.client.post(url, base, format='json', **auth_header(self.actor)).status_code, 400)
        self.assertEqual(self.client.post(url, {**base, 'import_reason': 'Barangay profiling records',
            'current_password': 'wrong'}, format='json', **auth_header(self.actor)).status_code, 400)
        self.assertEqual(Resident.objects.count(), 0)

    def test_template_has_education_dropdown_and_household_columns(self):
        import io
        import zipfile
        result = self.client.post('/api/residents/export/', {'template': True}, format='json', **auth_header(self.actor))
        self.assertEqual(result.status_code, 200)
        with zipfile.ZipFile(io.BytesIO(result.content)) as book:
            sheet = book.read('xl/worksheets/sheet1.xml').decode()
            example_sheet = book.read('xl/worksheets/sheet4.xml').decode()
            instruction_sheet = book.read('xl/worksheets/sheet3.xml').decode()
            workbook = book.read('xl/workbook.xml').decode()
            self.assertIn('Household Group Code', sheet)
            self.assertIn('<dataValidations', sheet)
            self.assertIn('EducationLevels', workbook)
            self.assertNotIn('on School', sheet)
            self.assertNotIn('Housewife', sheet)
            self.assertIn('Amihan', example_sheet)
            self.assertIn('Cancel saves nothing', instruction_sheet)
            self.assertIn('College Graduate', instruction_sheet)
            self.assertIn('CSV or XLSX only', instruction_sheet)
            self.assertNotIn('Amihan', sheet)


class ResidentCreationTests(TestCase):
    def setUp(self):
        self.super_admin = User.objects.create_user(username='super_test', password='test', role='super_admin')
        self.admin = User.objects.create_user(username='admin_test', password='test', role='admin')
        self.client = APIClient()
        self.head_data = {
            'first_name': 'Test', 'last_name': 'Head', 'birth_date': '1990-01-01',
            'gender': 'Male', 'civil_status': 'Single', 'employment_status': 'Employed',
            'house_block_lot_no': '10', 'street_purok_sitio_subd': 'Purok 1',
            'barangay': 'Sto. Niño', 'city_municipality': 'Quezon City',
            'educational_attainment': ['Grade 12'], 'household_role': 'head',
            'tenure_type': 'owned',
        }

    def post_as(self, user, data):
        return self.client.post('/api/residents/', data, format='json', **auth_header(user))

    def test_backup_download_requires_super_admin_password_and_audits_attempt(self):
        import io
        import zipfile
        archive = io.BytesIO()
        with zipfile.ZipFile(archive, 'w') as package:
            package.writestr('barangay_records.backup', 'backup fixture')
        url = '/api/backups/download/'
        self.assertEqual(self.client.post(url, {'current_password': 'test'}, format='json',
                                          **auth_header(self.admin)).status_code, 403)
        self.assertEqual(self.client.post(url, {'current_password': 'wrong'}, format='json',
                                          **auth_header(self.super_admin)).status_code, 400)
        self.assertTrue(AuditLog.objects.filter(action='BACKUP DOWNLOAD DENIED', actor=self.super_admin).exists())
        with patch('api.views.create_downloadable_backup', return_value=(io.BytesIO(archive.getvalue()),
                   {'database_sha256': 'fixture', 'database_bytes': 14, 'media_included': False})):
            response = self.client.post(url, {'current_password': 'test'}, format='json',
                                        **auth_header(self.super_admin))
        self.assertEqual(response.status_code, 200)
        self.assertIn('.zip', response['Content-Disposition'])
        with zipfile.ZipFile(io.BytesIO(b''.join(response.streaming_content))) as package:
            self.assertEqual(package.read('barangay_records.backup'), b'backup fixture')
        response.close()
        self.assertTrue(AuditLog.objects.filter(action='BACKUP DOWNLOAD STARTED', actor=self.super_admin).exists())

    def test_unlinked_review_requires_explicit_link_and_admin_approval(self):
        head = Resident.objects.create(first_name='Head', last_name='Person')
        orphan = Resident.objects.create(first_name='Orphan', last_name='Resident', address='Same address')
        household = Household.objects.create(household_head=self.super_admin, household_head_resident=head, address='Same address', status='active')
        HouseholdMember.objects.create(household=household, resident=head, relationship='Head of the Family')
        url = '/api/households/unlinked-residents/'
        queue = self.client.get(url, **auth_header(self.super_admin))
        self.assertEqual([item['id'] for item in queue.data['residents']], [orphan.id])
        self.assertEqual(HouseholdMember.objects.filter(resident=orphan).count(), 0)
        payload = {'resident_id': orphan.id, 'household_id': household.id, 'relationship': 'Child'}
        self.assertEqual(self.client.post(url, payload, format='json', **auth_header(self.admin)).status_code, 400)
        request_result = self.client.post(url, {**payload, 'reason': 'Confirmed family member'}, format='json', **auth_header(self.admin))
        self.assertEqual(request_result.status_code, 202)
        self.assertEqual(HouseholdMember.objects.filter(resident=orphan).count(), 0)
        change = HouseholdChangeRequest.objects.get(action='update', status='pending', household=household)
        approval = self.client.post(f'/api/household-change-requests/{change.id}/decision/',
                                    {'decision': 'approve', 'decision_reason': 'Verified'}, format='json', **auth_header(self.super_admin))
        self.assertEqual(approval.status_code, 200)
        self.assertTrue(HouseholdMember.objects.filter(resident=orphan, household=household).exists())
        self.assertEqual(self.client.get(url, **auth_header(self.super_admin)).data['residents'], [])

    def test_super_admin_explicit_household_link_is_audited(self):
        head = Resident.objects.create(first_name='Head', last_name='Person')
        orphan = Resident.objects.create(first_name='Other', last_name='Resident')
        household = Household.objects.create(household_head=self.super_admin, household_head_resident=head, address='Sto. Nino', status='active')
        HouseholdMember.objects.create(household=household, resident=head, relationship='Head of the Family')
        response = self.client.post('/api/households/unlinked-residents/',
                                    {'resident_id': orphan.id, 'household_id': household.id, 'relationship': 'Renter'},
                                    format='json', **auth_header(self.super_admin))
        self.assertEqual(response.status_code, 200)
        self.assertTrue(HouseholdMember.objects.filter(resident=orphan, household=household, relationship='Renter').exists())
        self.assertTrue(AuditLog.objects.filter(action='LINK RESIDENT TO HOUSEHOLD', actor=self.super_admin).exists())

    def test_average_household_members_counts_people_not_families(self):
        people = [Resident.objects.create(first_name=f'Member{i}', last_name='Family') for i in range(5)]
        first = Household.objects.create(household_head=self.super_admin, household_head_resident=people[0], address='One', status='active')
        second = Household.objects.create(household_head=self.super_admin, household_head_resident=people[3], address='Two', status='active')
        Household.objects.create(household_head=self.super_admin, address='Empty', status='active')
        for person in people[:3]:
            HouseholdMember.objects.create(household=first, resident=person, relationship='Member')
        HouseholdMember.objects.create(household=second, resident=people[3], relationship='Head of the Family')
        HouseholdMember.objects.create(household=second, resident=people[4], relationship='Member')
        response = self.client.get('/api/stats/summary/', **auth_header(self.super_admin))
        self.assertEqual(response.data['stats']['households'], 2)
        self.assertEqual(response.data['stats']['average_household_members'], 2.5)
        people[4].is_archived = True
        people[4].save(update_fields=['is_archived'])
        response = self.client.get('/api/stats/summary/', **auth_header(self.super_admin))
        self.assertEqual(response.data['stats']['average_household_members'], 2.0)

    def test_bulk_import_creates_unlinked_residents_and_skips_duplicates(self):
        data = {
            'first_name': 'Maria', 'last_name': 'Santos', 'birth_date': '1995-01-31',
            'gender': 'Female', 'civil_status': 'Single', 'employment_status': 'Employed',
            'educational_attainment': ['College Graduate'], 'house_block_lot_no': '10',
            'street_purok_sitio_subd': 'Main Street', 'barangay': 'Sto. Niño',
        }
        rows = [{'row_number': 2, 'data': data}, {'row_number': 3, 'data': data},
                {'row_number': 4, 'data': {**data, 'first_name': 'Incomplete', 'birth_date': ''}}]
        url = '/api/residents/import/'
        self.assertEqual(self.client.post(url, {'rows': rows}, format='json', **auth_header(self.admin)).status_code, 403)
        self.assertEqual(self.client.post(url, {'rows': rows}, format='json', **auth_header(self.super_admin)).status_code, 400)
        self.assertEqual(self.client.post(url, {'rows': rows, 'import_reason': 'Barangay profiling records',
            'current_password': 'wrong'}, format='json', **auth_header(self.super_admin)).status_code, 400)
        self.assertEqual(Resident.objects.count(), 0)
        response = self.client.post(url, {'rows': rows, 'import_reason': 'Barangay profiling records',
            'current_password': 'test'}, format='json', **auth_header(self.super_admin))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['counts'], {'added': 1, 'skipped': 1, 'failed': 1})
        self.assertEqual(Resident.objects.count(), 1)
        self.assertEqual(Household.objects.count(), 0)
        self.assertEqual(HouseholdMember.objects.count(), 0)
        self.assertEqual(AuditLog.objects.filter(action='IMPORT RESIDENT DATA').count(), 1)
        self.assertEqual(AuditLog.objects.get(action='IMPORT RESIDENT DATA').reason, 'Barangay profiling records')

    def test_rbi_spreadsheet_export_has_saved_column_widths_and_audit(self):
        import io
        import zipfile
        import xml.etree.ElementTree as ET
        person = Resident.objects.create(first_name='Maria', last_name='Santos', birth_date='1995-01-31',
                                         gender='Female', house_block_lot_no='123', street_purok_sitio_subd='Main Street')
        url = '/api/residents/export/'
        request_data = {'fields': ['house_block_lot_no', 'street_purok_sitio_subd', 'last_name', 'first_name', 'birth_date'],
                        'resident_ids': [person.id]}
        self.assertEqual(self.client.post(url, request_data, format='json', **auth_header(self.admin)).status_code, 403)
        response = self.client.post(url, request_data, format='json', **auth_header(self.super_admin))
        self.assertEqual(response.status_code, 200)
        self.assertIn('.xlsx', response['Content-Disposition'])
        with zipfile.ZipFile(io.BytesIO(response.content)) as book:
            sheet = ET.fromstring(book.read('xl/worksheets/sheet1.xml'))
            ns = {'x': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
            widths = [float(col.attrib['width']) for col in sheet.findall('x:cols/x:col', ns)]
            self.assertEqual(widths, [14, 30, 22, 22, 9, 9, 11])
            cell_text = ''.join(text.text or '' for text in sheet.findall('.//x:t', ns))
            self.assertIn('Maria', cell_text)
            self.assertIn('DATABASE / PROFILING', cell_text)
        self.assertTrue(AuditLog.objects.filter(action='EXPORT RESIDENT DATA', actor=self.super_admin).exists())

        from django.core.files.uploadedfile import SimpleUploadedFile
        uploaded = SimpleUploadedFile('residents.xlsx', response.content,
                                      content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        preview = self.client.post('/api/residents/import/preview/', {'file': uploaded},
                                   format='multipart', **auth_header(self.super_admin))
        self.assertEqual(preview.status_code, 200)
        self.assertIn('Surname', preview.data['headers'])
        self.assertIn('Maria', preview.data['dataRows'][0])
        self.assertEqual(preview.data['rowNumbers'], [6])

    def test_import_template_matches_dashboard_columns_without_resident_data(self):
        import io
        import zipfile
        import xml.etree.ElementTree as ET
        url = '/api/residents/export/'
        self.assertEqual(self.client.post(url, {'template': True}, format='json', **auth_header(self.admin)).status_code, 403)
        response = self.client.post(url, {'template': True}, format='json', **auth_header(self.super_admin))
        self.assertEqual(response.status_code, 200)
        self.assertIn('resident_import_template.xlsx', response['Content-Disposition'])
        with zipfile.ZipFile(io.BytesIO(response.content)) as book:
            ns = {'x': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
            sheet = ET.fromstring(book.read('xl/worksheets/sheet1.xml'))
            rows = sheet.findall('x:sheetData/x:row', ns)
            self.assertEqual([int(row.attrib['r']) for row in rows], [1, 2, 4, 5])
            labels = [cell.find('.//x:t', ns).text for cell in rows[-1].findall('x:c', ns)]
            self.assertEqual(labels[:5], ['House #', 'Street Name', 'Surname', 'Given', 'Middle'])
            merges = [item.attrib['ref'] for item in sheet.findall('x:mergeCells/x:mergeCell', ns)]
            self.assertTrue({'A4:B4', 'C4:E4', 'G4:I4', 'K4:N4', 'R4:T4'}.issubset(merges), merges)
            for derived_col in ('Age', 'Housewife', 'on School', 'out of School'):
                self.assertNotIn(derived_col, labels)
            self.assertEqual(labels[-10:], ['Head of the Family', 'Senior', 'PWD', 'Solo Parent',
                                            'Employment Status', 'Educational Attainment', 'Indigent',
                                            'Household Group Code', 'Housing Tenure', 'Relationship to Head'])
        self.assertTrue(AuditLog.objects.filter(action='DOWNLOAD RESIDENT IMPORT TEMPLATE', actor=self.super_admin).exists())

    def test_missing_required_information_saves_nothing(self):
        response = self.post_as(self.super_admin, {**self.head_data, 'house_block_lot_no': ''})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Resident.objects.count(), 0)
        self.assertEqual(Household.objects.count(), 0)

    def test_head_then_explicit_member_creates_one_household(self):
        response = self.post_as(self.super_admin, self.head_data)
        self.assertEqual(response.status_code, 201)
        household = Household.objects.get()
        member_data = {
            **self.head_data, 'first_name': 'Test', 'last_name': 'Child',
            'birth_date': '2012-01-01', 'household_role': 'member',
            'household_id': household.id, 'relationship_to_head': 'Child',
        }
        response = self.post_as(self.super_admin, member_data)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Household.objects.count(), 1)
        self.assertEqual(HouseholdMember.objects.get(resident__last_name='Child').relationship, 'Child')

    def test_invalid_member_selection_saves_nothing(self):
        member_data = {**self.head_data, 'household_role': 'member', 'household_id': 9999, 'relationship_to_head': 'Child'}
        response = self.post_as(self.super_admin, member_data)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Resident.objects.count(), 0)

    def test_household_failure_rolls_back_resident(self):
        with patch('api.views.attach_new_resident_to_household', side_effect=RuntimeError('household failed')):
            with self.assertRaises(RuntimeError):
                self.post_as(self.super_admin, self.head_data)
        self.assertEqual(Resident.objects.count(), 0)
        self.assertEqual(Household.objects.count(), 0)

    def test_admin_request_creates_record_only_after_approval(self):
        response = self.post_as(self.admin, {**self.head_data, 'reason': 'New resident registration'})
        self.assertEqual(response.status_code, 202)
        self.assertEqual(Resident.objects.count(), 0)
        request_id = response.data['request_id']
        approval = self.client.post(
            f'/api/resident-change-requests/{request_id}/decision/',
            {'decision': 'approve', 'decision_reason': 'Verified'},
            format='json', **auth_header(self.super_admin),
        )
        self.assertEqual(approval.status_code, 200)
        self.assertEqual(Resident.objects.count(), 1)
        self.assertEqual(Household.objects.count(), 1)

    def test_pwd_id_dates_are_saved_with_resident(self):
        data = {**self.head_data, 'sector': 'PWD', 'sector_id': {
            'has_id': True, 'issued_on': '2025-01-01',
            'expires_on': '2030-01-01', 'lifetime': False,
        }}
        response = self.post_as(self.super_admin, data)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(ResidentSectorId.objects.get().expires_on.isoformat(), '2030-01-01')

    def test_missing_id_expiry_blocks_resident_creation(self):
        data = {**self.head_data, 'sector': 'Single Parent', 'sector_id': {
            'has_id': True, 'issued_on': '2025-01-01',
            'expires_on': '', 'lifetime': False,
        }}
        response = self.post_as(self.super_admin, data)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Resident.objects.count(), 0)

    def test_admin_approval_saves_id(self):
        data = {**self.head_data, 'sector': 'Single Parent', 'reason': 'Verified registration',
                'sector_id': {'has_id': True, 'issued_on': '2025-01-01',
                              'expires_on': '2026-01-01', 'lifetime': False}}
        response = self.post_as(self.admin, data)
        self.assertEqual(response.status_code, 202)
        self.assertEqual(ResidentSectorId.objects.count(), 0)
        approval = self.client.post(
            f"/api/resident-change-requests/{response.data['request_id']}/decision/",
            {'decision': 'approve', 'decision_reason': 'Verified'},
            format='json', **auth_header(self.super_admin),
        )
        self.assertEqual(approval.status_code, 200)
        self.assertEqual(ResidentSectorId.objects.get().kind, 'Single Parent')


class HouseholdLifecycleAndDuplicateTests(TestCase):
    def setUp(self):
        self.super_admin = User.objects.create_user(username='super_hh', password='test', role='super_admin')
        self.admin = User.objects.create_user(username='admin_hh', password='test', role='admin')
        self.client = APIClient()
        self.head_data = {
            'first_name': 'Ana', 'last_name': 'Reyes', 'birth_date': '1988-05-10',
            'gender': 'Female', 'civil_status': 'Single', 'employment_status': 'Employed',
            'house_block_lot_no': '1719', 'street_purok_sitio_subd': 'Balic Balic',
            'barangay': 'Sto. Niño', 'city_municipality': 'Quezon City',
            'educational_attainment': ['College'], 'household_role': 'head',
            'tenure_type': 'owned',
        }

    def post_resident(self, user, data):
        return self.client.post('/api/residents/', data, format='json', **auth_header(user))

    def test_super_admin_archive_sets_is_archived_and_shows_in_archive(self):
        res = self.post_resident(self.super_admin, self.head_data)
        self.assertEqual(res.status_code, 201)
        hh = Household.objects.get()

        # Archiving via PUT with status=inactive also sets is_archived=True
        put_res = self.client.put(
            f'/api/households/{hh.id}/',
            {'status': 'inactive'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(put_res.status_code, 200)
        hh.refresh_from_db()
        self.assertEqual(hh.status, 'inactive')
        self.assertTrue(hh.is_archived)

        archive_res = self.client.get('/api/archive/', **auth_header(self.super_admin))
        self.assertEqual(archive_res.status_code, 200)
        self.assertEqual([h['id'] for h in archive_res.data['households']], [hh.id])

        # Restoring brings it back to active and visible in /api/households/
        restore_res = self.client.post(
            '/api/archive/',
            {'type': 'household', 'id': hh.id, 'reason': 'Returned to barangay'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(restore_res.status_code, 200)
        hh.refresh_from_db()
        self.assertFalse(hh.is_archived)
        self.assertEqual(hh.status, 'active')

    def test_archiving_only_resident_moves_empty_household_to_archive_and_blocks_empty_restore(self):
        res = self.post_resident(self.super_admin, self.head_data)
        self.assertEqual(res.status_code, 201)
        resident = Resident.objects.get()
        hh = Household.objects.get()

        del_res = self.client.delete(
            f'/api/residents/{resident.id}/',
            {'reason': 'Moved out'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(del_res.status_code, 200)
        hh.refresh_from_db()
        self.assertTrue(hh.is_archived)
        self.assertEqual(hh.status, 'inactive')
        self.assertIsNone(hh.household_head_resident)

        # Cannot restore while household has 0 active members
        bad_restore = self.client.post(
            '/api/archive/',
            {'type': 'household', 'id': hh.id, 'reason': 'Attempt restore while empty'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(bad_restore.status_code, 400)

        # Restore resident first, then restore household -> head is reassigned
        self.client.post(
            '/api/archive/',
            {'type': 'resident', 'id': resident.id, 'reason': 'Resident moved back'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        ok_restore = self.client.post(
            '/api/archive/',
            {'type': 'household', 'id': hh.id, 'reason': 'Household reactivated'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(ok_restore.status_code, 200)
        hh.refresh_from_db()
        self.assertFalse(hh.is_archived)
        self.assertEqual(hh.status, 'active')
        self.assertEqual(hh.household_head_resident_id, resident.id)

    def test_duplicate_active_household_at_same_address_is_blocked(self):
        first = self.post_resident(self.super_admin, self.head_data)
        self.assertEqual(first.status_code, 201)

        second_head = {**self.head_data, 'first_name': 'Ben', 'birth_date': '1991-02-02'}
        second = self.post_resident(self.super_admin, second_head)
        self.assertEqual(second.status_code, 400)
        self.assertEqual(Household.objects.count(), 1)
        self.assertEqual(Resident.objects.count(), 1)

    def test_empty_inactive_household_is_reused_instead_of_creating_duplicate(self):
        empty_hh = Household.objects.create(
            household_head=self.admin,
            household_head_resident=None,
            house_block_lot_no='1719',
            street_purok_sitio_subd='Balic Balic',
            barangay='Sto. Niño',
            city_municipality='Quezon City',
            address='1719, Balic Balic, Sto. Niño, Quezon City',
            tenure_type='owned',
            status='inactive',
            is_archived=True,
        )

        res = self.post_resident(self.super_admin, self.head_data)
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Household.objects.count(), 1)
        empty_hh.refresh_from_db()
        self.assertEqual(empty_hh.status, 'active')
        self.assertFalse(empty_hh.is_archived)
        self.assertEqual(empty_hh.household_head_resident_id, res.data['resident']['id'])

    def test_approved_create_requests_persist_created_foreign_keys(self):
        res_req = self.post_resident(self.admin, {**self.head_data, 'reason': 'New resident'})
        self.assertEqual(res_req.status_code, 202)
        rcr_id = res_req.data['request_id']
        approval = self.client.post(
            f'/api/resident-change-requests/{rcr_id}/decision/',
            {'decision': 'approve', 'decision_reason': 'OK'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(approval.status_code, 200)
        rcr = ResidentChangeRequest.objects.get(pk=rcr_id)
        self.assertIsNotNone(rcr.resident_id)

        # Also test HouseholdChangeRequest create approval persists household_id
        other_resident = Resident.objects.create(
            first_name='Carlo', last_name='Cruz', birth_date='1995-03-03',
            gender='Male', civil_status='Single',
            house_block_lot_no='22', street_purok_sitio_subd='Sampaguita',
            barangay='Sto. Niño', city_municipality='Quezon City',
            address='22, Sampaguita, Sto. Niño, Quezon City',
        )
        hh_req = self.client.post(
            '/api/households/',
            {
                'house_block_lot_no': '22',
                'street_purok_sitio_subd': 'Sampaguita',
                'barangay': 'Sto. Niño',
                'city_municipality': 'Quezon City',
                'address': '22, Sampaguita, Sto. Niño, Quezon City',
                'tenure_type': 'owned',
                'household_head_resident_id': other_resident.id,
                'member_ids': [other_resident.id],
                'reason': 'New household',
            },
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.admin)}',
        )
        self.assertEqual(hh_req.status_code, 202)
        hcr_id = hh_req.data['request_id']
        hh_approval = self.client.post(
            f'/api/household-change-requests/{hcr_id}/decision/',
            {'decision': 'approve', 'decision_reason': 'Approved'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(hh_approval.status_code, 200)
        hcr = HouseholdChangeRequest.objects.get(pk=hcr_id)
        self.assertIsNotNone(hcr.household_id)

    def test_restore_empty_household_by_assigning_new_head_and_members(self):
        new_head = Resident.objects.create(
            first_name='Marco', last_name='Santos', birth_date='1990-01-15',
            gender='Male', civil_status='Married',
            house_block_lot_no='1719', street_purok_sitio_subd='Balic Balic',
            barangay='Sto. Niño', city_municipality='Quezon City',
            address='1719, Balic Balic, Sto. Niño, Quezon City',
        )
        member = Resident.objects.create(
            first_name='Liza', last_name='Santos', birth_date='1992-06-20',
            gender='Female', civil_status='Married',
            house_block_lot_no='1719', street_purok_sitio_subd='Balic Balic',
            barangay='Sto. Niño', city_municipality='Quezon City',
            address='1719, Balic Balic, Sto. Niño, Quezon City',
        )
        empty_hh = Household.objects.create(
            household_head=self.super_admin,
            household_head_resident=None,
            house_block_lot_no='1719',
            street_purok_sitio_subd='Balic Balic',
            barangay='Sto. Niño',
            city_municipality='Quezon City',
            address='1719, Balic Balic, Sto. Niño, Quezon City',
            tenure_type='owned',
            status='inactive',
            is_archived=True,
        )

        # Stats summary excludes empty/archived households
        stats_before = self.client.get('/api/stats/summary/', **auth_header(self.super_admin))
        self.assertEqual(stats_before.status_code, 200)
        self.assertEqual(stats_before.data['stats']['households'], 0)

        restore_res = self.client.post(
            '/api/archive/',
            {
                'type': 'household',
                'id': empty_hh.id,
                'reason': 'New family moved into this house',
                'household_head_resident_id': new_head.id,
                'member_ids': [new_head.id, member.id],
                'member_relationships': [
                    {'resident_id': new_head.id, 'relationship': 'Head of the Family'},
                    {'resident_id': member.id, 'relationship': 'Spouse'},
                ],
            },
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(restore_res.status_code, 200)
        empty_hh.refresh_from_db()
        self.assertFalse(empty_hh.is_archived)
        self.assertEqual(empty_hh.status, 'active')
        self.assertEqual(empty_hh.household_head_resident_id, new_head.id)
        self.assertEqual(HouseholdMember.objects.filter(household=empty_hh).count(), 2)
        self.assertEqual(HouseholdMember.objects.get(household=empty_hh, resident=member).relationship, 'Spouse')

        stats_after = self.client.get('/api/stats/summary/', **auth_header(self.super_admin))
        self.assertEqual(stats_after.data['stats']['households'], 1)

    def test_admin_resident_and_household_actions_require_reason_and_create_requests(self):
        # Create baseline resident + household via super admin
        created = self.post_resident(self.super_admin, self.head_data)
        self.assertEqual(created.status_code, 201)
        resident = Resident.objects.get()
        hh = Household.objects.get()

        # Admin resident ADD without reason -> 400
        no_reason_add = self.post_resident(
            self.admin,
            {**self.head_data, 'first_name': 'New', 'house_block_lot_no': '99', 'reason': '   '},
        )
        self.assertEqual(no_reason_add.status_code, 400)

        # Admin resident UPDATE without reason -> 400; with reason -> 202 pending request
        no_reason_upd = self.client.put(
            f'/api/residents/{resident.id}/',
            {'first_name': 'Ana Marie', 'reason': ''},
            format='json', **auth_header(self.admin),
        )
        self.assertEqual(no_reason_upd.status_code, 400)
        ok_upd = self.client.put(
            f'/api/residents/{resident.id}/',
            {'first_name': 'Ana Marie', 'reason': 'Name correction'},
            format='json', **auth_header(self.admin),
        )
        self.assertEqual(ok_upd.status_code, 202)

        # Admin resident ARCHIVE without reason -> 400; with reason -> 202 pending request
        no_reason_del = self.client.delete(
            f'/api/residents/{resident.id}/',
            {'reason': ''},
            format='json', **auth_header(self.admin),
        )
        self.assertEqual(no_reason_del.status_code, 400)
        ok_del = self.client.delete(
            f'/api/residents/{resident.id}/',
            {'reason': 'Moved away'},
            format='json', **auth_header(self.admin),
        )
        self.assertEqual(ok_del.status_code, 202)
        resident.refresh_from_db()
        self.assertFalse(resident.is_archived)

        # Admin household ARCHIVE via DELETE without reason -> 400; with reason -> 202 pending request
        no_reason_hh_del = self.client.delete(
            f'/api/households/{hh.id}/',
            {'reason': ''},
            format='json', **auth_header(self.admin),
        )
        self.assertEqual(no_reason_hh_del.status_code, 400)
        ok_hh_del = self.client.delete(
            f'/api/households/{hh.id}/',
            {'reason': 'House demolished'},
            format='json', **auth_header(self.admin),
        )
        self.assertEqual(ok_hh_del.status_code, 202)
        hh.refresh_from_db()
        self.assertFalse(hh.is_archived)
        self.assertEqual(
            HouseholdChangeRequest.objects.filter(household=hh, action='archive', status='pending').count(),
            1,
        )

    def test_cancelled_status_filter_on_request_lists(self):
        res_req = self.post_resident(self.admin, {**self.head_data, 'reason': 'Test cancel'})
        self.assertEqual(res_req.status_code, 202)
        rcr_id = res_req.data['request_id']

        # Cancel it
        cancel_res = self.client.post(
            f'/api/resident-change-requests/{rcr_id}/cancel/',
            {'reason': 'Duplicate entry'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.admin)}',
        )
        self.assertEqual(cancel_res.status_code, 200)

        # Create a second pending request so we verify cancelled filter excludes pending
        pending_req = self.post_resident(
            self.admin,
            {**self.head_data, 'first_name': 'Second', 'house_block_lot_no': '88', 'reason': 'Still pending'},
        )
        self.assertEqual(pending_req.status_code, 202)

        cancelled_list = self.client.get(
            '/api/resident-change-requests/?status=cancelled',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(cancelled_list.status_code, 200)
        self.assertEqual([item['id'] for item in cancelled_list.data['requests']], [rcr_id])

    def test_indigent_and_out_of_school_saved_and_counted_in_demographics(self):
        res = self.post_resident(
            self.super_admin,
            {
                **self.head_data,
                'employment_status': 'Out of School',
                'sector': 'Single Parent',
                'is_indigent': True,
            },
        )
        self.assertEqual(res.status_code, 201)
        resident = Resident.objects.get()
        self.assertTrue(resident.is_indigent)
        self.assertEqual(resident.employment_status, 'Out of School')

        stats = self.client.get('/api/stats/summary/', **auth_header(self.super_admin))
        self.assertEqual(stats.status_code, 200)
        demo = stats.data['stats']['demographics']
        self.assertEqual(demo['indigent'], 1)
        self.assertEqual(demo['out_of_school'], 1)
        self.assertEqual(demo['solo_parent'], 1)

    def test_archive_requires_reason_for_super_admin_and_tracks_archiver_and_approver(self):
        # Create two residents in separate households
        r1_res = self.post_resident(self.super_admin, self.head_data)
        self.assertEqual(r1_res.status_code, 201)
        r1 = Resident.objects.get(pk=r1_res.data['resident']['id'])
        hh1 = Household.objects.get(household_head_resident=r1)

        r2_res = self.post_resident(
            self.super_admin,
            {
                **self.head_data,
                'first_name': 'Maria',
                'last_name': 'Santos',
                'house_block_lot_no': '456',
                'street_purok_sitio_subd': 'Rizal St',
            },
        )
        self.assertEqual(r2_res.status_code, 201)
        r2 = Resident.objects.get(pk=r2_res.data['resident']['id'])
        hh2 = Household.objects.get(household_head_resident=r2)

        # 1. Super Admin archiving resident/household without reason is blocked
        no_reason_res = self.client.delete(
            f'/api/residents/{r1.id}/',
            {},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(no_reason_res.status_code, 400)

        no_reason_hh = self.client.delete(
            f'/api/households/{hh1.id}/',
            {'reason': '   '},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(no_reason_hh.status_code, 400)

        # 2. Super Admin archives r1 directly with a reason
        ok_sa = self.client.delete(
            f'/api/residents/{r1.id}/',
            {'reason': 'Relocated to another municipality'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(ok_sa.status_code, 200)
        r1.refresh_from_db()
        self.assertTrue(r1.is_archived)
        self.assertEqual(r1.archive_reason, 'Relocated to another municipality')
        self.assertEqual(r1.archived_by_id, self.super_admin.id)
        self.assertIsNone(r1.archive_approved_by_id)
        self.assertIsNotNone(r1.archived_at)

        # 3. Admin requests archiving r2 with a reason -> Super Admin approves
        admin_req = self.client.delete(
            f'/api/residents/{r2.id}/',
            {'reason': 'Duplicate entry verified by barangay staff'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.admin)}',
        )
        self.assertEqual(admin_req.status_code, 202)
        req_id = admin_req.data['request_id']

        approve = self.client.post(
            f'/api/resident-change-requests/{req_id}/decision/',
            {'decision': 'approve', 'decision_reason': 'Verified'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(approve.status_code, 200)
        r2.refresh_from_db()
        self.assertTrue(r2.is_archived)
        self.assertEqual(r2.archive_reason, 'Duplicate entry verified by barangay staff')
        self.assertEqual(r2.archived_by_id, self.admin.id)
        self.assertEqual(r2.archive_approved_by_id, self.super_admin.id)
        self.assertIsNotNone(r2.archived_at)

        # 4. /api/archive/ returns enriched audit info + full household_info + sector_id
        arch = self.client.get('/api/archive/', **auth_header(self.super_admin))
        self.assertEqual(arch.status_code, 200)
        by_id = {item['id']: item for item in arch.data['residents']}

        self.assertEqual(by_id[r1.id]['archive_reason'], 'Relocated to another municipality')
        self.assertEqual(by_id[r1.id]['archived_by_info']['id'], self.super_admin.id)
        self.assertIsNone(by_id[r1.id]['archive_approved_by_info'])
        self.assertIsNotNone(by_id[r1.id]['household_info'])

        self.assertEqual(by_id[r2.id]['archive_reason'], 'Duplicate entry verified by barangay staff')
        self.assertEqual(by_id[r2.id]['archived_by_info']['id'], self.admin.id)
        self.assertEqual(by_id[r2.id]['archive_approved_by_info']['id'], self.super_admin.id)
        self.assertIsNotNone(by_id[r2.id]['household_info'])

        # 5. Restoring without a reason is blocked
        bad_restore_r1 = self.client.post(
            '/api/archive/',
            {'type': 'resident', 'id': r1.id},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(bad_restore_r1.status_code, 400)

        # 6. Restoring r1 with a reason clears archive metadata and logs reason to Audit Trails
        restore_r1 = self.client.post(
            '/api/archive/',
            {'type': 'resident', 'id': r1.id, 'reason': 'Resident returned to the barangay'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {issue_access_token(self.super_admin)}',
        )
        self.assertEqual(restore_r1.status_code, 200)
        r1.refresh_from_db()
        self.assertFalse(r1.is_archived)
        self.assertIsNone(r1.archive_reason)
        self.assertIsNone(r1.archived_by_id)
        self.assertIsNone(r1.archive_approved_by_id)
        self.assertIsNone(r1.archived_at)

        # 7. Audit trails show both archive reasons and restore reasons
        trails_res = self.client.get('/api/audit-trails/', **auth_header(self.super_admin))
        self.assertEqual(trails_res.status_code, 200)
        trails = trails_res.data['trails']
        archive_reasons = [t['request_reason'] for t in trails if t['action'] == 'ARCHIVE RESIDENT']
        restore_reasons = [t['request_reason'] for t in trails if t['action'] == 'RESTORE RESIDENT']
        self.assertIn('Relocated to another municipality', archive_reasons)
        self.assertIn('Duplicate entry verified by barangay staff', archive_reasons)
        self.assertIn('Resident returned to the barangay', restore_reasons)


class SecurityHardeningTests(TestCase):
    def test_certificate_officials_are_saved_with_password_and_audited(self):
        url = '/api/settings/barangay/'
        self.assertEqual(self.client.get(url).status_code, 401)
        self.assertEqual(self.client.get(url, **auth_header(self.admin)).data['data']['officials'], {})
        names = {
            'punong_barangay': 'Barangay Official',
            'punong_barangay_details': 'Committee on Peace & Order\nKatarungang Pambarangay',
            'secretary': 'Office Secretary',
            'secretary_details': '',
        }
        self.assertEqual(self.client.put(url, {'officials': names}, format='json', **auth_header(self.super_admin)).status_code, 400)
        response = self.client.put(url, {
            'officials': names, 'current_password': 'StrongPassword123!',
        }, format='json', **auth_header(self.super_admin))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get(url, **auth_header(self.admin)).data['data']['officials'], names)
        log = AuditLog.objects.get(action='UPDATE BARANGAY SETTINGS')
        self.assertEqual(log.details['original_data']['officials'], {})
        self.assertEqual(log.details['resulting_data']['officials'], names)

        updated = {**names, 'punong_barangay': 'New Barangay Official',
                   'punong_barangay_details': 'New committee assignment'}
        response = self.client.put(url, {
            'officials': updated, 'current_password': 'StrongPassword123!',
        }, format='json', **auth_header(self.super_admin))
        self.assertEqual(response.status_code, 200)
        latest = AuditLog.objects.filter(action='UPDATE BARANGAY SETTINGS').order_by('-id').first()
        self.assertEqual(latest.actor, self.super_admin)
        self.assertEqual(latest.details['original_data']['officials'], names)
        self.assertEqual(latest.details['resulting_data']['officials'], updated)

        with patch('api.views.log_audit_event', return_value=None):
            rejected = self.client.put(url, {
                'officials': {**updated, 'secretary': 'Another Secretary'},
                'current_password': 'StrongPassword123!',
            }, format='json', **auth_header(self.super_admin))
        self.assertEqual(rejected.status_code, 503)
        self.assertEqual(BarangaySettings.get_settings().officials, updated)

    def test_settings_require_password_and_audit_only_changes(self):
        sa = auth_header(self.super_admin)
        profile_url = '/api/user/me/update/'
        settings_url = '/api/settings/barangay/'
        for url, payload in ((profile_url, {'first_name': 'Changed'}), (settings_url, {'name': 'Changed'})):
            self.assertEqual(self.client.put(url, payload, format='json', **sa).status_code, 400)
            self.assertEqual(self.client.put(url, {**payload, 'current_password': 'wrong'}, format='json', **sa).status_code, 400)
        self.super_admin.refresh_from_db()
        self.assertNotEqual(self.super_admin.first_name, 'Changed')

        response = self.client.put(profile_url, {'first_name': 'Changed', 'current_password': 'StrongPassword123!'}, format='json', **sa)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(AuditLog.objects.filter(action='UPDATE PROFILE').count(), 1)
        self.client.put(profile_url, {'first_name': 'Changed', 'current_password': 'StrongPassword123!'}, format='json', **sa)
        self.assertEqual(AuditLog.objects.filter(action='UPDATE PROFILE').count(), 1)

        response = self.client.put(settings_url, {'name': 'Barangay Changed', 'current_password': 'StrongPassword123!'}, format='json', **sa)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(AuditLog.objects.filter(action='UPDATE BARANGAY SETTINGS').count(), 1)
        self.assertIn('name', AuditLog.objects.get(action='UPDATE BARANGAY SETTINGS').details['changed_fields'])
        self.client.put(settings_url, {'name': 'Barangay Changed', 'current_password': 'StrongPassword123!'}, format='json', **sa)
        self.assertEqual(AuditLog.objects.filter(action='UPDATE BARANGAY SETTINGS').count(), 1)

    def test_active_admin_can_refresh_and_continue(self):
        refreshed = self.client.post('/api/token/refresh/', format='json', **auth_header(self.admin))
        self.assertEqual(refreshed.status_code, 200)
        self.assertIn('access_token', refreshed.data)
        residents = self.client.get('/api/residents/', HTTP_AUTHORIZATION=f"Bearer {refreshed.data['access_token']}")
        self.assertEqual(residents.status_code, 200)

    def test_forwarded_ip_requires_trusted_proxy(self):
        from django.test import RequestFactory
        request = RequestFactory().get('/', HTTP_X_FORWARDED_FOR='203.0.113.10', REMOTE_ADDR='198.51.100.20')
        self.assertEqual(get_client_ip(request), '198.51.100.20')
        with override_settings(TRUSTED_PROXY_IPS=('198.51.100.20',)):
            self.assertEqual(get_client_ip(request), '203.0.113.10')

    def setUp(self):
        self.super_admin = User.objects.create_user(
            username='sec_super', password='StrongPassword123!', role='super_admin', email='sa@brgy.local'
        )
        self.admin = User.objects.create_user(
            username='sec_admin', password='AdminPassword123!', role='admin', email='adm@brgy.local'
        )
        self.client = APIClient()
        self.head_data = {
            'first_name': 'Elena', 'last_name': 'Dizon', 'birth_date': '1985-04-12',
            'gender': 'Female', 'civil_status': 'Single', 'employment_status': 'Employed',
            'house_block_lot_no': '45', 'street_purok_sitio_subd': 'Mabini St',
            'barangay': 'Sto. Niño', 'city_municipality': 'Quezon City',
            'educational_attainment': ['College/Course'], 'household_role': 'head',
            'tenure_type': 'owned', 'contact_no': '09171234567', 'email_address': 'elena@example.com',
        }

    def test_login_generic_errors_progressive_lockout_and_audit_log(self):
        # 1. Unknown username vs wrong password return identical generic message with NO 'field' key
        bad_user = self.client.post(
            '/api/login/', {'username': 'nobody_here', 'password': 'wrong'}, format='json'
        )
        bad_pw_1 = self.client.post(
            '/api/login/', {'username': 'sec_admin', 'password': 'wrong1'}, format='json'
        )
        self.assertEqual(bad_user.status_code, 401)
        self.assertEqual(bad_pw_1.status_code, 401)
        self.assertEqual(bad_user.data['message'], 'Invalid username or password')
        self.assertEqual(bad_pw_1.data['message'], 'Invalid username or password')
        self.assertNotIn('field', bad_user.data)
        self.assertNotIn('field', bad_pw_1.data)

        # 2. 2nd fail -> 401; 3rd fail -> 429 (~30s cooldown) + LOGIN LOCKOUT logged
        bad_pw_2 = self.client.post(
            '/api/login/', {'username': 'sec_admin', 'password': 'wrong2'}, format='json'
        )
        self.assertEqual(bad_pw_2.status_code, 401)

        bad_pw_3 = self.client.post(
            '/api/login/', {'username': 'sec_admin', 'password': 'wrong3'}, format='json'
        )
        self.assertEqual(bad_pw_3.status_code, 429)
        self.assertTrue(25 <= bad_pw_3.data['retry_after'] <= 30)
        self.assertTrue(AuditLog.objects.filter(action='LOGIN LOCKOUT').exists())

        # Even valid password during active cooldown is rejected with 429
        during_lock = self.client.post(
            '/api/login/', {'username': 'sec_admin', 'password': 'AdminPassword123!'}, format='json'
        )
        self.assertEqual(during_lock.status_code, 429)

        # 3. Expire 30s lock, trigger 4th & 5th failures -> 5m (300s) cooldown
        LoginAttempt.objects.update(locked_until=timezone.now() - timedelta(seconds=1))

        self.client.post('/api/login/', {'username': 'sec_admin', 'password': 'wrong4'}, format='json')
        bad_pw_5 = self.client.post(
            '/api/login/', {'username': 'sec_admin', 'password': 'wrong5'}, format='json'
        )
        self.assertEqual(bad_pw_5.status_code, 429)
        self.assertTrue(295 <= bad_pw_5.data['retry_after'] <= 300)

        # 4. Advance to 9 fails + expired lock, trigger 10th failure -> 15m (900s) cooldown
        attempt = LoginAttempt.objects.get(username='sec_admin')
        attempt.failed_count = 9
        attempt.save(update_fields=['failed_count'])
        LoginAttempt.objects.update(locked_until=timezone.now() - timedelta(seconds=1))

        bad_pw_10 = self.client.post(
            '/api/login/', {'username': 'sec_admin', 'password': 'wrong10'}, format='json'
        )
        self.assertEqual(bad_pw_10.status_code, 429)
        self.assertTrue(895 <= bad_pw_10.data['retry_after'] <= 900)

        # 5. Expire lock -> valid login succeeds, resets failed_count, returns signed access_token
        LoginAttempt.objects.update(locked_until=timezone.now() - timedelta(seconds=1))

        ok_login = self.client.post(
            '/api/login/', {'username': 'sec_admin', 'password': 'AdminPassword123!'}, format='json'
        )
        self.assertEqual(ok_login.status_code, 200)
        self.assertIn('access_token', ok_login.data)
        attempt.refresh_from_db()
        self.assertEqual(attempt.failed_count, 0)
        self.assertIsNone(attempt.locked_until)

    def test_spoofed_x_user_id_rejected_and_role_permissions_enforced(self):
        # Spoofed X-User-ID header without signed Bearer token MUST fail with 401
        spoof_res = self.client.get('/api/residents/', HTTP_X_USER_ID=str(self.super_admin.id))
        self.assertEqual(spoof_res.status_code, 401)

        # Create a resident and document as Super Admin for testing endpoints
        res_create = self.client.post(
            '/api/residents/', self.head_data, format='json', **auth_header(self.super_admin)
        )
        self.assertEqual(res_create.status_code, 201)
        resident_id = res_create.data['resident']['id']

        doc_create = self.client.post(
            '/api/documents/log/',
            {'resident': resident_id, 'document_type': 'Certificate of Residency', 'purpose': 'Employment'},
            format='json', **auth_header(self.admin),
        )
        self.assertEqual(doc_create.status_code, 201)
        doc_id = doc_create.data['document']['id']
        self.assertEqual(doc_create.data['document']['status'], 'prepared')

        # Admin is blocked (403) from all Super Admin-only endpoints
        admin_hdr = auth_header(self.admin)
        self.assertEqual(self.client.get(f'/api/residents/{resident_id}/', **admin_hdr).status_code, 403)
        self.assertEqual(self.client.get('/api/archive/', **admin_hdr).status_code, 403)
        self.assertEqual(self.client.post('/api/archive/', {}, format='json', **admin_hdr).status_code, 403)
        self.assertEqual(self.client.get('/api/audit-trails/', **admin_hdr).status_code, 403)
        self.assertEqual(
            self.client.post('/api/audit-trails/log-export/', {'action': 'EXPORT CSV REPORT'}, format='json', **admin_hdr).status_code,
            403,
        )
        self.assertEqual(self.client.get('/api/accounts/admin/', **admin_hdr).status_code, 403)
        self.assertEqual(self.client.post('/api/user/create/', {}, format='json', **admin_hdr).status_code, 403)
        self.assertEqual(
            self.client.put(f'/api/user/{self.admin.id}/update/', {'first_name': 'X'}, format='json', **admin_hdr).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(f'/api/user/{self.super_admin.id}/deactivate/', {}, format='json', **admin_hdr).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(f'/api/user/{self.super_admin.id}/reset-password/', {}, format='json', **admin_hdr).status_code,
            403,
        )
        self.assertEqual(
            self.client.put('/api/settings/barangay/', {'barangay': 'Hack'}, format='json', **admin_hdr).status_code,
            403,
        )
        self.assertEqual(self.client.get('/api/stats/documents/', **admin_hdr).status_code, 403)
        self.assertEqual(
            self.client.post(f'/api/documents/{doc_id}/revoke/', {'reason': 'Try revoke'}, format='json', **admin_hdr).status_code,
            403,
        )

        # Super Admin succeeds on those endpoints
        sa_hdr = auth_header(self.super_admin)
        self.assertEqual(self.client.get(f'/api/residents/{resident_id}/', **sa_hdr).status_code, 200)
        self.assertEqual(self.client.get('/api/stats/documents/', **sa_hdr).status_code, 200)
        self.assertEqual(
            self.client.post(
                '/api/audit-trails/log-export/',
                {'action': 'EXPORT PDF REPORT', 'details': 'Exported report'},
                format='json', **sa_hdr,
            ).status_code,
            200,
        )

    def test_audit_trails_are_immutable_in_api_and_orm(self):
        log = AuditLog.objects.create(
            actor=self.super_admin, action='TEST EVENT', details={'note': 'Immutable check'}
        )
        sa_hdr = auth_header(self.super_admin)

        # API PUT, PATCH, DELETE blocked with 403 even for Super Admin
        for method in ('put', 'patch', 'delete'):
            res_list = getattr(self.client, method)('/api/audit-trails/', {}, format='json', **sa_hdr)
            res_detail = getattr(self.client, method)(f'/api/audit-trails/{log.id}/', {}, format='json', **sa_hdr)
            self.assertEqual(res_list.status_code, 403)
            self.assertEqual(res_detail.status_code, 403)

        # ORM instance mutation/deletion and QuerySet bulk update/delete raise PermissionDenied
        log.details = {'note': 'Tampered'}
        with self.assertRaises(PermissionDenied):
            log.save()
        with self.assertRaises(PermissionDenied):
            log.delete()
        with self.assertRaises(PermissionDenied):
            AuditLog.objects.filter(pk=log.pk).update(details={'note': 'Tampered bulk'})
        with self.assertRaises(PermissionDenied):
            AuditLog.objects.filter(pk=log.pk).delete()

        # Logout endpoint automatically writes USER LOGOUT
        logout_res = self.client.post('/api/logout/', {'reason': 'Idle timeout'}, format='json', **sa_hdr)
        self.assertEqual(logout_res.status_code, 200)
        self.assertTrue(AuditLog.objects.filter(actor=self.super_admin, action='USER LOGOUT').exists())

    def test_serializer_stripping_and_server_authoritative_documents(self):
        sa_hdr = auth_header(self.super_admin)
        admin_hdr = auth_header(self.admin)

        res_create = self.client.post('/api/residents/', self.head_data, format='json', **sa_hdr)
        self.assertEqual(res_create.status_code, 201)
        resident_id = res_create.data['resident']['id']

        # Active resident list excludes internal archive FKs / unused provincial columns
        res_list = self.client.get('/api/residents/', **admin_hdr)
        self.assertEqual(res_list.status_code, 200)
        item = res_list.data['residents'][0]
        self.assertNotIn('archive_reason', item)
        self.assertNotIn('archived_by', item)
        self.assertNotIn('is_archived', item)
        self.assertNotIn('provincial_province', item)
        # Active fields needed for Admin update requests remain intact
        self.assertEqual(item['first_name'], 'Elena')

        # Household list strips staff account email/last_login and nested member contact/email PII
        hh_list = self.client.get('/api/households/', **admin_hdr)
        self.assertEqual(hh_list.status_code, 200)
        hh_item = hh_list.data['households'][0]
        self.assertNotIn('email', hh_item['household_head'])
        self.assertNotIn('last_login', hh_item['household_head'])
        member_res = hh_item['member_relationships'][0]['resident']
        self.assertNotIn('contact_no', member_res)
        self.assertNotIn('email_address', member_res)

        # Document issuance ignores spoofed client control_number & issued_by
        spoof_doc = self.client.post(
            '/api/documents/log/',
            {
                'resident': resident_id,
                'document_type': 'Certificate of Indigency',
                'purpose': 'Medical Assistance',
                'control_number': 'FAKE-0000-99999',
                'issued_by': self.super_admin.id,
            },
            format='json', **admin_hdr,
        )
        self.assertEqual(spoof_doc.status_code, 201)
        doc_payload = spoof_doc.data['document']
        self.assertNotEqual(doc_payload['control_number'], 'FAKE-0000-99999')
        self.assertTrue(doc_payload['control_number'].startswith('BRGY-'))
        self.assertEqual(doc_payload['issued_by']['id'], self.admin.id)

        # Preparing and opening print must not count as issuance. Only a confirmed
        # issued copy enters completed document counts and the issue log.
        doc_id = doc_payload['id']
        self.assertEqual(doc_payload['status'], 'prepared')
        self.assertEqual(self.client.get('/api/stats/documents/', **sa_hdr).data['stats']['total_documents'], 0)
        self.assertEqual(self.client.post(f'/api/documents/{doc_id}/complete/', format='json').status_code, 401)
        other_admin = User.objects.create_user(username='other_staff', password='OtherPassword123!', role='admin')
        self.assertEqual(self.client.post(f'/api/documents/{doc_id}/complete/', format='json', **auth_header(other_admin)).status_code, 403)
        complete_res = self.client.post(f'/api/documents/{doc_id}/complete/', format='json', **admin_hdr)
        self.assertEqual(complete_res.status_code, 200)
        self.assertEqual(complete_res.data['document']['status'], 'completed')
        self.assertEqual(self.client.get('/api/stats/documents/', **sa_hdr).data['stats']['total_documents'], 1)
        self.assertEqual(self.client.post(f'/api/documents/{doc_id}/complete/', format='json', **admin_hdr).status_code, 400)

        # Audit trails exposes document purpose in reason / request_reason for ISSUE DOCUMENT
        trails_res = self.client.get('/api/audit-trails/', **sa_hdr)
        self.assertEqual(trails_res.status_code, 200)
        issue_trail = next(t for t in trails_res.data['trails'] if t['action'] == 'ISSUE DOCUMENT')
        self.assertEqual(issue_trail['request_reason'], 'Medical Assistance')
        self.assertEqual(issue_trail['reason'], 'Medical Assistance')

        # Super Admin revokes document -> excluded from active stats and logged
        revoke_res = self.client.post(
            f'/api/documents/{doc_id}/revoke/',
            {'reason': 'Typographical error on printed certificate'},
            format='json', **sa_hdr,
        )
        self.assertEqual(revoke_res.status_code, 200)
        doc_obj = Document.objects.get(pk=doc_id)
        self.assertEqual(doc_obj.status, 'revoked')
        self.assertEqual(doc_obj.revoked_by_id, self.super_admin.id)
        self.assertTrue(AuditLog.objects.filter(action='REVOKE DOCUMENT').exists())

        doc_stats = self.client.get('/api/stats/documents/', **sa_hdr)
        self.assertEqual(doc_stats.data['stats']['total_documents'], 0)

    def test_token_expiry_and_password_change_invalidation(self):
        # Expired token is rejected with 401
        token = issue_access_token(self.admin)
        with override_settings(ACCESS_TOKEN_TTL_SECONDS=-1):
            expired_res = self.client.get('/api/residents/', HTTP_AUTHORIZATION=f'Bearer {token}')
            self.assertEqual(expired_res.status_code, 401)

        # First-login / admin-reset user (requires_password_change=True) can set new password without current_password
        first_login_user = User.objects.create_user(
            username='revie_staff',
            password='TempPassword123!',
            role='admin',
            requires_password_change=True,
        )
        setup_token = issue_access_token(first_login_user)
        setup_res = self.client.post(
            '/api/user/me/reset-password/',
            {'new_password': 'RevieNewPassword789!'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {setup_token}',
        )
        self.assertEqual(setup_res.status_code, 200)
        self.assertIn('access_token', setup_res.data)
        first_login_user.refresh_from_db()
        self.assertFalse(first_login_user.requires_password_change)
        self.assertTrue(first_login_user.check_password('RevieNewPassword789!'))

        # Once setup is complete (requires_password_change=False), changing password without current_password fails
        missing_curr_res = self.client.post(
            '/api/user/me/reset-password/',
            {'new_password': 'AnotherPassword999!'},
            format='json',
            HTTP_AUTHORIZATION=f"Bearer {setup_res.data['access_token']}",
        )
        self.assertEqual(missing_curr_res.status_code, 400)
        self.assertEqual(missing_curr_res.data['message'], 'Current password is incorrect.')

        # Changing password invalidates old token and returns fresh valid token
        fresh_token = issue_access_token(self.admin)
        pw_res = self.client.post(
            '/api/user/me/reset-password/',
            {'current_password': 'AdminPassword123!', 'new_password': 'UpdatedAdminPassword456!'},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {fresh_token}',
        )
        self.assertEqual(pw_res.status_code, 200)
        self.assertIn('access_token', pw_res.data)

        old_tok_res = self.client.get('/api/residents/', HTTP_AUTHORIZATION=f'Bearer {fresh_token}')
        self.assertEqual(old_tok_res.status_code, 401)

        new_tok_res = self.client.get(
            '/api/residents/', HTTP_AUTHORIZATION=f"Bearer {pw_res.data['access_token']}"
        )
        self.assertEqual(new_tok_res.status_code, 200)


    def test_document_prepared_print_outcome_reprint_complete_and_revoke_workflow(self):
        sa_hdr = auth_header(self.super_admin)
        admin_hdr = auth_header(self.admin)
        other_admin = User.objects.create_user(
            username='other_doc_admin', password='OtherPassword123!', role='admin'
        )
        other_admin_hdr = auth_header(other_admin)

        res_create = self.client.post('/api/residents/', self.head_data, format='json', **sa_hdr)
        self.assertEqual(res_create.status_code, 201)
        resident_id = res_create.data['resident']['id']

        # 1. Admin clicks Print Document -> creates 'prepared' document (NOT counted as issued)
        for missing_purpose in ('', '   '):
            rejected = self.client.post('/api/documents/log/', {
                'resident_id': resident_id, 'document_type': 'certificate_of_indigency',
                'purpose': missing_purpose,
            }, format='json', **admin_hdr)
            self.assertEqual(rejected.status_code, 400)
        prep_admin = self.client.post(
            '/api/documents/log/',
            {
                'resident_id': resident_id,
                'document_type': 'certificate_of_indigency',
                'purpose': 'Scholarship Application',
            },
            format='json', **admin_hdr,
        )
        self.assertEqual(prep_admin.status_code, 201)
        admin_doc_id = prep_admin.data['document_id']
        admin_ctrl = prep_admin.data['control_number']
        self.assertEqual(prep_admin.data['document']['status'], 'prepared')
        self.assertIsNone(prep_admin.data['document']['completion_date'])

        edit_url = f'/api/documents/{admin_doc_id}/edit/'
        corrected = {
            'recipient_name': 'Corrected Recipient', 'address': 'Corrected Address',
            'civil_status': 'Single', 'age': 25, 'paper_size': 'A4',
            'document_type': 'certificate_of_indigency', 'purpose': 'School Requirement',
        }
        self.assertEqual(self.client.patch(edit_url, corrected, format='json', **other_admin_hdr).status_code, 403)
        self.assertEqual(self.client.patch(edit_url, {**corrected, 'purpose': '  '}, format='json', **admin_hdr).status_code, 400)
        edited = self.client.patch(edit_url, corrected, format='json', **admin_hdr)
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(edited.data['document']['control_number'], admin_ctrl)
        self.assertEqual(edited.data['document']['recipient_address'], 'Corrected Address')
        purpose_change = AuditLog.objects.filter(action='UPDATE PREPARED DOCUMENT', target_id=admin_ctrl).latest('id')
        self.assertEqual(purpose_change.details['original_data']['purpose'], 'Scholarship Application')
        self.assertEqual(purpose_change.details['resulting_data']['purpose'], 'School Requirement')

        # Prepared documents are excluded from both dashboard summary and report document stats
        self.assertEqual(self.client.get('/api/stats/summary/', **admin_hdr).data['stats']['documents'], 0)
        self.assertEqual(self.client.get('/api/stats/documents/', **sa_hdr).data['stats']['total_documents'], 0)

        # 2. Print window closes -> Admin selects "No, Not Issued"
        # Another Admin cannot report print outcome on someone else's prepared document
        self.assertEqual(
            self.client.post(f'/api/documents/{admin_doc_id}/print-outcome/', format='json', **other_admin_hdr).status_code,
            403,
        )
        not_issued_res = self.client.post(
            f'/api/documents/{admin_doc_id}/print-outcome/', format='json', **admin_hdr
        )
        self.assertEqual(not_issued_res.status_code, 200)
        self.assertEqual(Document.objects.get(pk=admin_doc_id).status, 'prepared')
        self.assertEqual(self.client.get('/api/stats/summary/', **admin_hdr).data['stats']['documents'], 0)

        # Verify no physical seal wording is recorded in audit reason
        not_issued_log = AuditLog.objects.filter(action='DOCUMENT NOT ISSUED', target_id=admin_ctrl).latest('id')
        self.assertNotIn('seal', (not_issued_log.reason or '').lower())

        # 3. Admin reprints the same prepared document (same control_number) and selects "Yes, Issued"
        complete_admin = self.client.post(
            f'/api/documents/{admin_doc_id}/complete/', format='json', **admin_hdr
        )
        self.assertEqual(complete_admin.status_code, 200)
        self.assertEqual(complete_admin.data['document']['control_number'], admin_ctrl)
        self.assertEqual(complete_admin.data['document']['status'], 'completed')
        self.assertEqual(self.client.patch(edit_url, corrected, format='json', **admin_hdr).status_code, 400)
        self.assertIsNotNone(complete_admin.data['document']['completion_date'])
        self.assertEqual(self.client.get('/api/stats/summary/', **admin_hdr).data['stats']['documents'], 1)
        self.assertEqual(self.client.get('/api/stats/documents/', **sa_hdr).data['stats']['total_documents'], 1)
        self.assertIn({'purpose': 'School Requirement', 'count': 1},
                      self.client.get('/api/stats/documents/', **sa_hdr).data['stats']['document_purposes'])

        # Completed documents cannot be re-marked as unissued or re-completed
        self.assertEqual(
            self.client.post(f'/api/documents/{admin_doc_id}/print-outcome/', format='json', **admin_hdr).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(f'/api/documents/{admin_doc_id}/complete/', format='json', **admin_hdr).status_code,
            400,
        )

        # Admin cannot revoke (even their own issued document)
        self.assertEqual(
            self.client.post(
                f'/api/documents/{admin_doc_id}/revoke/', {'reason': 'Admin attempt'}, format='json', **admin_hdr
            ).status_code,
            403,
        )

        # 4. Super Admin workflow: prepare -> "No, Not Issued" -> reprint -> "Yes, Issued" -> revoke
        prep_sa = self.client.post(
            '/api/documents/log/',
            {
                'resident_id': resident_id,
                'document_type': 'certificate_of_residency',
                'purpose': 'Employment / Job Application',
            },
            format='json', **sa_hdr,
        )
        self.assertEqual(prep_sa.status_code, 201)
        sa_doc_id = prep_sa.data['document_id']
        sa_ctrl = prep_sa.data['control_number']
        self.assertNotEqual(sa_ctrl, admin_ctrl)
        # Still only 1 completed document while Super Admin's copy is prepared
        self.assertEqual(self.client.get('/api/stats/documents/', **sa_hdr).data['stats']['total_documents'], 1)

        self.assertEqual(
            self.client.post(f'/api/documents/{sa_doc_id}/print-outcome/', format='json', **sa_hdr).status_code,
            200,
        )
        self.assertEqual(self.client.get('/api/stats/documents/', **sa_hdr).data['stats']['total_documents'], 1)

        self.assertEqual(
            self.client.post(f'/api/documents/{sa_doc_id}/complete/', format='json', **sa_hdr).status_code,
            200,
        )
        self.assertEqual(self.client.get('/api/stats/documents/', **sa_hdr).data['stats']['total_documents'], 2)

        # Super Admin revokes their document -> count returns to 1
        self.assertEqual(
            self.client.post(
                f'/api/documents/{sa_doc_id}/revoke/', {'reason': 'Damaged printout'}, format='json', **sa_hdr
            ).status_code,
            200,
        )
        self.assertEqual(self.client.get('/api/stats/documents/', **sa_hdr).data['stats']['total_documents'], 1)

        # Verify all 4 audit actions exist with accurate reasons/purposes
        trails = self.client.get('/api/audit-trails/', **sa_hdr).data['trails']
        actions_for_admin_doc = [t['action'] for t in trails if t['target_id'] == admin_ctrl]
        self.assertIn('PREPARE DOCUMENT', actions_for_admin_doc)
        self.assertIn('DOCUMENT NOT ISSUED', actions_for_admin_doc)
        self.assertIn('ISSUE DOCUMENT', actions_for_admin_doc)
        actions_for_sa_doc = [t['action'] for t in trails if t['target_id'] == sa_ctrl]
        self.assertIn('REVOKE DOCUMENT', actions_for_sa_doc)
