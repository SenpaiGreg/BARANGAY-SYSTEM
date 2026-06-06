from django.contrib import admin
from django.urls import path, include
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny

class RootAPIView(APIView):
    permission_classes = [AllowAny]
    
    def get(self, request):
        return Response({
            'name': 'Barangay Profiling and Record Management System',
            'version': '1.0',
            'database': 'PostgreSQL',
            'description': 'Backend API for barangay management system',
            'endpoints': {
                'health': '/api/',
                'login': '/api/login/',
                'user_detail': '/api/user/detail/',
                'user_create': '/api/user/create/',
                'admin': '/admin/'
            }
        })

urlpatterns = [
    path('', RootAPIView.as_view()),
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),]