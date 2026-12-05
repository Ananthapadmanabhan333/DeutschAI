"""Roles and permissions.

Every signed-in, active user is a learner and may act on their own data. Staff roles add
permissions on top. Roles are read from ``identity.user_roles`` on every request (not from the
token), so granting or revoking a role takes effect immediately.
"""

from collections.abc import Iterable
from enum import StrEnum


class Role(StrEnum):
    CONTENT_EDITOR = "content_editor"
    CONTENT_REVIEWER = "content_reviewer"
    SUPPORT = "support"
    EXAMINER = "examiner"  # runs mock orals and reports on them (docs/EXAMS.md)
    AI_QUALITY_REVIEWER = "ai_quality_reviewer"  # works the AI report queue (docs/OPERATIONS.md)
    PRODUCT_ANALYST = "product_analyst"  # reads the product dashboards (docs/ANALYTICS.md)
    FINANCE = "finance"
    ADMIN = "admin"


class Permission(StrEnum):
    CONTENT_READ_ALL = "content:read_all"  # includes drafts and archived items
    CONTENT_WRITE = "content:write"  # create, edit and delete drafts
    CONTENT_PUBLISH = "content:publish"  # publish and archive
    USERS_READ = "users:read"
    USERS_MANAGE = "users:manage"  # suspend and reactivate accounts
    ROLES_MANAGE = "roles:manage"
    BILLING_READ = "billing:read"  # any user's subscriptions and payments
    ACHIEVEMENTS_MANAGE = "achievements:manage"
    AI_READ_USAGE = "ai:read_usage"  # AI call counts, tokens and estimated cost
    AI_MANAGE = "ai:manage"  # see routes and run provider checks (which cost money)
    INSIGHTS_READ_EXPERIMENTS = "insights:read_experiments"  # aggregate experiment results
    EXAMS_CHECKPOINTS = "exams:checkpoints"  # schedule mock orals and enter examiner reports
    EXAMS_RESULTS = "exams:results"  # verify reported exam results, run calibration
    QUALITY_REVIEW = "quality:review"  # learners' reports on AI answers: triage and reply
    USERS_EXPORT = "users:export"  # export everything stored about a learner (with a reason)
    USERS_DELETE = "users:delete"  # delete a learner's account on request (with a reason)
    CONFIG_MANAGE = "config:manage"  # change runtime settings and feature switches
    AUDIT_READ = "audit:read"  # read the audit log of staff actions
    BILLING_MANAGE = "billing:manage"  # give plans, refund payments, decide refund requests
    PLANS_MANAGE = "plans:manage"  # edit the plan catalogue; prices need a second person
    ANALYTICS_READ = "analytics:read"  # product dashboards: aggregates only, views audited
    BETA_MANAGE = "beta:manage"  # create and revoke closed-beta invite codes
    FEEDBACK_TRIAGE = "feedback:triage"  # learners' feedback and bug reports: triage


ROLE_PERMISSIONS: dict[Role, frozenset[Permission]] = {
    Role.CONTENT_EDITOR: frozenset({Permission.CONTENT_READ_ALL, Permission.CONTENT_WRITE}),
    Role.CONTENT_REVIEWER: frozenset({Permission.CONTENT_READ_ALL, Permission.CONTENT_PUBLISH}),
    Role.SUPPORT: frozenset(
        {
            Permission.USERS_READ,
            Permission.USERS_EXPORT,
            Permission.USERS_DELETE,
            Permission.BILLING_READ,
            Permission.BILLING_MANAGE,
            Permission.EXAMS_RESULTS,
            Permission.BETA_MANAGE,
            Permission.FEEDBACK_TRIAGE,
        }
    ),
    Role.EXAMINER: frozenset({Permission.EXAMS_CHECKPOINTS}),
    Role.AI_QUALITY_REVIEWER: frozenset(
        {Permission.QUALITY_REVIEW, Permission.AI_READ_USAGE, Permission.FEEDBACK_TRIAGE}
    ),
    Role.PRODUCT_ANALYST: frozenset({Permission.ANALYTICS_READ, Permission.AI_READ_USAGE}),
    Role.FINANCE: frozenset(
        {
            Permission.BILLING_READ,
            Permission.BILLING_MANAGE,
            Permission.PLANS_MANAGE,
            Permission.AI_READ_USAGE,
            Permission.ANALYTICS_READ,
        }
    ),
    Role.ADMIN: frozenset(Permission),
}


def permissions_for(roles: Iterable[Role]) -> frozenset[Permission]:
    granted: set[Permission] = set()
    for role in roles:
        granted |= ROLE_PERMISSIONS[role]
    return frozenset(granted)
