from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('api', '0029_document_prepared_status')]

    operations = [
        migrations.AddField('document', 'recipient_address', models.TextField(blank=True, default='')),
        migrations.AddField('document', 'recipient_civil_status', models.CharField(max_length=40, blank=True, default='')),
        migrations.AddField('document', 'recipient_age', models.PositiveSmallIntegerField(blank=True, null=True)),
        migrations.AddField('document', 'paper_size', models.CharField(max_length=20, blank=True, default='A4')),
    ]
