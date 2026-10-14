from django.urls import path
from . import views

app_name = 'api'

urlpatterns = [
    path('', views.HealthCheckView.as_view(), name='health-check'),
    path('stats/summary/', views.StatsSummaryView.as_view(), name='stats-summary'),
    path('login/', views.LoginView.as_view(), name='login'),
    path('user/detail/', views.UserDetailView.as_view(), name='user-detail'),
    path('user/me/', views.CurrentUserProfileView.as_view(), name='user-me'),
    path('user/me/update/', views.CurrentUserProfileUpdateView.as_view(), name='user-me-update'),
    path('user/me/reset-password/', views.CurrentUserPasswordResetView.as_view(), name='user-me-reset-password'),
    path('user/create/', views.UserCreateView.as_view(), name='user-create'),
    path('user/<int:pk>/update/', views.UserUpdateView.as_view(), name='user-update'),
    path('user/<int:pk>/deactivate/', views.UserDeactivateView.as_view(), name='user-deactivate'),
    path('user/<int:pk>/reset-password/', views.UserResetPasswordView.as_view(), name='user-reset-password'),
    path('accounts/admin/', views.AdminAccountsView.as_view(), name='admin-accounts'),
    path('residents/', views.ResidentListCreateView.as_view(), name='resident-list-create'),
    path('residents/<int:pk>/', views.ResidentDetailView.as_view(), name='resident-detail'),
    path('households/', views.HouseholdListCreateView.as_view(), name='household-list-create'),
    path('households/<int:pk>/', views.HouseholdDetailView.as_view(), name='household-detail'),
    path('resident-change-requests/', views.ResidentChangeRequestListView.as_view(), name='resident-change-request-list'),
    path('resident-change-requests/<int:pk>/decision/', views.ResidentChangeRequestDecisionView.as_view(), name='resident-change-request-decision'),
    path('resident-change-requests/<int:pk>/cancel/', views.ResidentChangeRequestCancelView.as_view(), name='resident-change-request-cancel'),
    path('household-change-requests/', views.HouseholdChangeRequestListView.as_view(), name='household-change-request-list'),
    path('household-change-requests/<int:pk>/decision/', views.HouseholdChangeRequestDecisionView.as_view(), name='household-change-request-decision'),
    path('household-change-requests/<int:pk>/cancel/', views.HouseholdChangeRequestCancelView.as_view(), name='household-change-request-cancel'),
    path('audit-trails/', views.AuditTrailListView.as_view(), name='audit-trail-list'),
    path('audit-trails/log-export/', views.LogExportView.as_view(), name='log-export'),
    path('settings/barangay/', views.BarangaySettingsView.as_view(), name='barangay-settings'),
    path('documents/log/', views.DocumentLogView.as_view(), name='document-log'),
    path('stats/documents/', views.DocumentStatsView.as_view(), name='document-stats'),
    path('archive/', views.ArchiveView.as_view(), name='archive'),
]
