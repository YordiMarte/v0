from datetime import timedelta
from pathlib import Path

import environ
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env(DJANGO_DEBUG=(bool, False))

SECRET_KEY = env("DJANGO_SECRET_KEY")
DEBUG = env("DJANGO_DEBUG")
PRODUCTION = env.bool("DJANGO_PRODUCTION", default=False)
if PRODUCTION and DEBUG:
    raise ImproperlyConfigured("DJANGO_DEBUG must be false in production.")

ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=["localhost", "127.0.0.1"])

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "core",
    "accounts",
    "organizations",
    "documents",
    "tickets",
    "assistant",
    "ingestion",
]

AUTH_USER_MODEL = "accounts.User"

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {"default": env.db("DATABASE_URL")}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    # Secure by default: every endpoint requires authentication unless it
    # explicitly opts out.
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_THROTTLE_RATES": {
        "auth": "10/min",
        "upload": "30/hour",
        "ask": "30/hour",
        "action": "60/hour",
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "AUTH_HEADER_TYPES": ("Bearer",),
    "DEFAULT_THROTTLE_RATES": {
        "auth": "10/min",
        "upload": "30/hour",
        "ask": "30/hour",
        "action": "60/hour",
    },
}

MEDIA_ROOT = BASE_DIR / "media"

DOCUMENT_MAX_UPLOAD_BYTES = env.int("DOCUMENT_MAX_UPLOAD_BYTES", default=10 * 1024 * 1024)

if env.bool("USE_S3", default=False):
    # Credentials come from the standard AWS chain (environment variables or an
    # IAM role), never from the code or the repository.
    AWS_STORAGE_BUCKET_NAME = env("AWS_STORAGE_BUCKET_NAME")
    AWS_S3_REGION_NAME = env("AWS_S3_REGION_NAME")
    AWS_S3_SIGNATURE_VERSION = "s3v4"
    AWS_S3_FILE_OVERWRITE = False
    AWS_DEFAULT_ACL = None  # private objects
    DEFAULT_FILE_BACKEND = "storages.backends.s3.S3Storage"
else:
    DEFAULT_FILE_BACKEND = "django.core.files.storage.FileSystemStorage"

STORAGES = {
    "default": {"BACKEND": DEFAULT_FILE_BACKEND},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
}

OPENAI_API_KEY = env("OPENAI_API_KEY", default="")
_DEFAULT_EMBEDDING_MODELS = {
    "local": "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
    "openai": "text-embedding-3-small",
}
# "local" runs inside the container; "openai" calls the OpenAI API.
EMBEDDING_PROVIDER = env("EMBEDDING_PROVIDER", default="local")
EMBEDDING_MODEL = env(
    "EMBEDDING_MODEL", default=_DEFAULT_EMBEDDING_MODELS.get(EMBEDDING_PROVIDER, "")
)
FASTEMBED_CACHE_DIR = env("FASTEMBED_CACHE_DIR", default=str(BASE_DIR / ".cache" / "fastembed"))

INGEST_CHUNK_SIZE = env.int("INGEST_CHUNK_SIZE", default=1000)
INGEST_CHUNK_OVERLAP = env.int("INGEST_CHUNK_OVERLAP", default=150)
INGEST_MAX_CHUNKS = env.int("INGEST_MAX_CHUNKS", default=2000)
INGEST_BATCH_SIZE = env.int("INGEST_BATCH_SIZE", default=100)
INGEST_STALE_MINUTES = env.int("INGEST_STALE_MINUTES", default=15)

# --- Assistant (RAG answers) ------------------------------------------------
# "ollama" talks to a local Ollama server; "openai" calls the OpenAI API.
LLM_PROVIDER = env("LLM_PROVIDER", default="ollama")
LLM_MODEL = env("LLM_MODEL", default="llama3.2:1b" if LLM_PROVIDER == "ollama" else "")
LLM_BASE_URL = env("LLM_BASE_URL", default="http://ollama:11434/v1")
# A small model on CPU can take a while to answer.
LLM_TIMEOUT_SECONDS = env.float("LLM_TIMEOUT_SECONDS", default=600.0)
LLM_MAX_TOKENS = env.int("LLM_MAX_TOKENS", default=300)

RAG_TOP_K = env.int("RAG_TOP_K", default=5)
# Cosine distance (0 = identical). Passages farther than this are not used.
# The right value depends on the embedding model: calibrate it with `manage.py ask`.
RAG_MAX_DISTANCE = env.float("RAG_MAX_DISTANCE", default=0.75)
RAG_HISTORY_MESSAGES = env.int("RAG_HISTORY_MESSAGES", default=4)

# --- Actions (tool calling) -------------------------------------------------
ASSISTANT_TOOLS_ENABLED = env.bool("ASSISTANT_TOOLS_ENABLED", default=True)
# A proposed action that is not confirmed within this time can no longer run.
ACTION_TTL_MINUTES = env.int("ACTION_TTL_MINUTES", default=15)

# --- Assistant switch -------------------------------------------------------
# Lets a constrained deployment (no model, no worker) refuse questions cleanly.
ASSISTANT_ENABLED = env.bool("ASSISTANT_ENABLED", default=True)

# --- Production hardening ---------------------------------------------------
CSRF_TRUSTED_ORIGINS = env.list("DJANGO_CSRF_TRUSTED_ORIGINS", default=[])
# The platform's health probe is plain HTTP and must not be redirected.
SECURE_REDIRECT_EXEMPT = [r"^api/health/$"]

if PRODUCTION:
    # Behind the platform's TLS-terminating proxy, which sets this header.
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    # Start low; raise it once HTTPS is confirmed to work everywhere.
    SECURE_HSTS_SECONDS = env.int("DJANGO_HSTS_SECONDS", default=3600)
    # Deliberate: no subdomain scope and no browser preload list.
    SILENCED_SYSTEM_CHECKS = ["security.W005", "security.W021"]

if not DEBUG:
    # Without this, a 500 error is not printed anywhere.
    LOGGING = {
        "version": 1,
        "disable_existing_loggers": False,
        "handlers": {"console": {"class": "logging.StreamHandler"}},
        "root": {
            "handlers": ["console"],
            "level": env("DJANGO_LOG_LEVEL", default="INFO"),
        },
    }
