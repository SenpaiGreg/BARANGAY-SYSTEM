# Generated for Django 6.0.2 on 2026-12-20
# Aligns migration state of Household.members with explicit through='api.HouseholdMember'
# (table api_household_members was created in 0012 and legacy household_members dropped in 0031).

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0031_drop_unused_legacy_tables'),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunSQL(
                    sql='DROP TABLE IF EXISTS "household_members";',
                    reverse_sql=migrations.RunSQL.noop,
                ),
            ],
            state_operations=[
                migrations.RemoveField(
                    model_name='household',
                    name='members',
                ),
                migrations.AddField(
                    model_name='household',
                    name='members',
                    field=models.ManyToManyField(
                        blank=True,
                        through='api.HouseholdMember',
                        through_fields=('household', 'resident'),
                        to='api.resident',
                    ),
                ),
            ],
        ),
    ]
