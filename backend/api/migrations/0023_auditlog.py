from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0022_householdchangerequest_processed_ip_and_more'),
    ]

    operations = [
        migrations.CreateModel(
            name='AuditLog',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('action', models.CharField(max_length=80)),
                ('category', models.CharField(choices=[('resident', 'Resident Management'), ('household', 'Household Management'), ('document', 'Document Issuance'), ('account', 'Account Management'), ('settings', 'Barangay Settings'), ('security', 'Security & Access')], default='resident', max_length=30)),
                ('actor_name', models.CharField(blank=True, max_length=150, null=True)),
                ('actor_role', models.CharField(blank=True, max_length=50, null=True)),
                ('ip_address', models.CharField(blank=True, max_length=45, null=True)),
                ('target_name', models.CharField(blank=True, max_length=200, null=True)),
                ('target_id', models.CharField(blank=True, max_length=50, null=True)),
                ('status', models.CharField(default='completed', max_length=30)),
                ('reason', models.TextField(blank=True, null=True)),
                ('decision_reason', models.TextField(blank=True, null=True)),
                ('details', models.JSONField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('actor', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='audit_logs', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'db_table': 'audit_log',
                'ordering': ['-created_at'],
            },
        ),
    ]
