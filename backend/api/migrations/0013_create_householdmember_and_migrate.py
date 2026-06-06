from django.db import migrations, models


def create_householdmember(apps, schema_editor):
    Household = apps.get_model('api', 'Household')
    Resident = apps.get_model('api', 'Resident')
    HouseholdMember = apps.get_model('api', 'HouseholdMember')

    for household in Household.objects.prefetch_related('members').all():
        for member in household.members.all():
            HouseholdMember.objects.create(
                household_id=household.id,
                resident_id=member.id,
                relationship='',
            )


def reverse_create_householdmember(apps, schema_editor):
    HouseholdMember = apps.get_model('api', 'HouseholdMember')
    HouseholdMember.objects.all().delete()


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0012_create_householdmember'),
    ]

    operations = [
        migrations.RunPython(create_householdmember, reverse_create_householdmember),
    ]
