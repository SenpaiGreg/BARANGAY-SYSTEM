from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0006_residentchangerequest_decision_reason'),
    ]

    operations = [
        migrations.AddField(
            model_name='residentchangerequest',
            name='original_data',
            field=models.JSONField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='residentchangerequest',
            name='resulting_data',
            field=models.JSONField(blank=True, null=True),
        ),
    ]
