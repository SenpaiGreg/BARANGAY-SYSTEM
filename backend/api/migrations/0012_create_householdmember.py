from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0011_resident_suffix_alter_resident_civil_status'),
    ]

    operations = [
        migrations.CreateModel(
            name='HouseholdMember',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('relationship', models.CharField(blank=True, max_length=120, null=True)),
                ('household', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='api.household')),
                ('resident', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='api.resident')),
            ],
            options={
                'db_table': 'api_household_members',
                'unique_together': {('household', 'resident')},
            },
        ),
    ]
