from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('api', '0028_security_hardening'),
    ]

    operations = [
        migrations.AlterField(
            model_name='document',
            name='status',
            field=models.CharField(
                max_length=20,
                default='completed',
                choices=[
                    ('pending', 'Pending'),
                    ('approved', 'Approved'),
                    ('rejected', 'Rejected'),
                    ('prepared', 'Prepared for Printing'),
                    ('completed', 'Completed'),
                    ('revoked', 'Revoked'),
                ],
            ),
        ),
    ]
