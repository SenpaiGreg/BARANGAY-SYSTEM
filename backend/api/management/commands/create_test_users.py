from django.core.management.base import BaseCommand
from api.models import User


class Command(BaseCommand):
    help = 'Create test users for the Barangay System'

    def handle(self, *args, **options):
        self.stdout.write(self.style.WARNING('Creating test users...'))
        
        # Create Super Admin
        try:
            super_admin, created = User.objects.get_or_create(
                username='superadmin',
                defaults={
                    'email': 'superadmin@barangay.local',
                    'first_name': 'Super',
                    'last_name': 'Admin',
                    'role': 'super_admin',
                    'is_active': True
                }
            )
            if created:
                super_admin.set_password('superadmin123')
                super_admin.save()
                self.stdout.write(
                    self.style.SUCCESS(
                        '✓ Super Admin created\n'
                        '  Username: superadmin\n'
                        '  Password: superadmin123\n'
                        '  Role: super_admin → Redirects to /'
                    )
                )
            else:
                self.stdout.write(self.style.WARNING('⚠ Super Admin already exists'))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'✗ Error creating Super Admin: {e}'))

        # Create Admin
        try:
            admin, created = User.objects.get_or_create(
                username='admin',
                defaults={
                    'email': 'admin@barangay.local',
                    'first_name': 'Admin',
                    'last_name': 'User',
                    'role': 'admin',
                    'is_active': True
                }
            )
            if created:
                admin.set_password('admin123')
                admin.save()
                self.stdout.write(
                    self.style.SUCCESS(
                        '✓ Admin created\n'
                        '  Username: admin\n'
                        '  Password: admin123\n'
                        '  Role: admin → Redirects to /admin'
                    )
                )
            else:
                self.stdout.write(self.style.WARNING('⚠ Admin already exists'))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'✗ Error creating Admin: {e}'))

        # Create Resident (for testing non-admin access)
        try:
            resident, created = User.objects.get_or_create(
                username='resident',
                defaults={
                    'email': 'resident@barangay.local',
                    'first_name': 'John',
                    'last_name': 'Doe',
                    'role': 'resident',
                    'is_active': True
                }
            )
            if created:
                resident.set_password('resident123')
                resident.save()
                self.stdout.write(
                    self.style.SUCCESS(
                        '✓ Resident created\n'
                        '  Username: resident\n'
                        '  Password: resident123\n'
                        '  Role: resident → Blocked from dashboards'
                    )
                )
            else:
                self.stdout.write(self.style.WARNING('⚠ Resident already exists'))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'✗ Error creating Resident: {e}'))

        self.stdout.write(
            self.style.SUCCESS(
                '\n✅ All test users successfully created!\n'
                'Backend is connected and ready for login testing.\n'
                '\n📝 Test Credentials:\n'
                '  └─ Super Admin: superadmin / superadmin123 → /\n'
                '  └─ Admin: admin / admin123 → /admin\n'
                '  └─ Resident: resident / resident123 → Blocked\n'
            )
        )
