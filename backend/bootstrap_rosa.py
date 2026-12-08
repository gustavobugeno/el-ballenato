import os

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password

User = get_user_model()
user = User.objects.filter(username="rosa").first()

if user:
    if not user.is_superuser:
        raise RuntimeError("The rosa account exists but is not a superuser.")
    print("Superuser rosa already exists; password was not changed.")
else:
    password = os.environ.get("DJANGO_SUPERUSER_PASSWORD")
    if not password:
        raise RuntimeError("DJANGO_SUPERUSER_PASSWORD must be set in Render.")

    validate_password(password, user=User(username="rosa"))
    User.objects.create_superuser(username="rosa", email="", password=password)
    print("Created superuser rosa.")
