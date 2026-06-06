from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0007_residentchangerequest_audit_snapshots'),
    ]

    operations = [
        migrations.AddField(
            model_name='household',
            name='household_head_resident',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='headed_households', to='api.resident'),
        ),
        migrations.AddField(
            model_name='household',
            name='household_no',
            field=models.CharField(blank=True, max_length=20, null=True, unique=True),
        ),
        migrations.AddField(
            model_name='household',
            name='purok',
            field=models.CharField(blank=True, max_length=100, null=True),
        ),
        migrations.AddField(
            model_name='household',
            name='tenure_type',
            field=models.CharField(choices=[('owned', 'Owned'), ('rent', 'Rent')], default='owned', max_length=20),
        ),
    ]
