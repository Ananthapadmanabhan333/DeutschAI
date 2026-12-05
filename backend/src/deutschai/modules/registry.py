"""Imports every module's models (so the metadata is complete) and collects the routers."""

from fastapi import APIRouter

from deutschai.modules.ai import api as ai_api
from deutschai.modules.ai import models as ai_models
from deutschai.modules.analytics import api as analytics_api
from deutschai.modules.analytics import models as analytics_models
from deutschai.modules.billing import api as billing_api
from deutschai.modules.billing import models as billing_models
from deutschai.modules.content import admin_api as content_admin_api
from deutschai.modules.content import api as content_api
from deutschai.modules.content import audio_api as content_audio_api
from deutschai.modules.content import models as content_models
from deutschai.modules.content import offline as content_offline
from deutschai.modules.engagement import api as engagement_api
from deutschai.modules.engagement import models as engagement_models
from deutschai.modules.exams import api as exams_api
from deutschai.modules.exams import models as exams_models
from deutschai.modules.identity import api as identity_api
from deutschai.modules.identity import models as identity_models
from deutschai.modules.insights import api as insights_api
from deutschai.modules.insights import models as insights_models
from deutschai.modules.learning import api as learning_api
from deutschai.modules.learning import engine_api as learning_engine_api
from deutschai.modules.learning import listening_api as learning_listening_api
from deutschai.modules.learning import models as learning_models
from deutschai.modules.learning import sync_api as learning_sync_api
from deutschai.modules.ops import account as ops_account
from deutschai.modules.ops import api as ops_api
from deutschai.modules.ops import models as ops_models
from deutschai.modules.quality import api as quality_api
from deutschai.modules.quality import feedback as quality_feedback
from deutschai.modules.quality import models as quality_models
from deutschai.modules.speech import api as speech_api
from deutschai.modules.speech import models as speech_models
from deutschai.modules.tutor import api as tutor_api
from deutschai.modules.tutor import models as tutor_models
from deutschai.modules.writing import api as writing_api
from deutschai.modules.writing import models as writing_models

MODEL_MODULES = (
    identity_models,
    content_models,
    learning_models,
    tutor_models,
    billing_models,
    engagement_models,
    ai_models,
    insights_models,
    writing_models,
    speech_models,
    exams_models,
    quality_models,
    ops_models,
    analytics_models,
)
SCHEMAS = tuple(module.SCHEMA for module in MODEL_MODULES)

ROUTERS: tuple[APIRouter, ...] = (
    identity_api.router,
    content_api.router,
    learning_api.router,
    learning_engine_api.router,
    learning_listening_api.router,
    learning_sync_api.router,
    content_offline.router,
    content_audio_api.media_router,
    tutor_api.router,
    insights_api.router,
    writing_api.router,
    speech_api.router,
    exams_api.router,
    billing_api.router,
    engagement_api.router,
    identity_api.admin_router,
    identity_api.invites_router,
    billing_api.admin_router,
    billing_api.admin_billing_router,
    analytics_api.router,
    analytics_api.admin_router,
    content_admin_api.admin_router,
    content_audio_api.admin_router,
    engagement_api.admin_router,
    ai_api.admin_router,
    insights_api.admin_router,
    exams_api.admin_router,
    quality_api.router,
    quality_api.admin_router,
    quality_feedback.router,
    quality_feedback.admin_router,
    ops_api.router,
    ops_account.me_router,
    ops_account.admin_router,
)
