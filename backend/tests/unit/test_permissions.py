from deutschai.modules.identity.permissions import (
    ROLE_PERMISSIONS,
    Permission,
    Role,
    permissions_for,
)


def test_learners_have_no_staff_permissions() -> None:
    assert permissions_for([]) == frozenset()


def test_admin_has_every_permission() -> None:
    assert permissions_for([Role.ADMIN]) == frozenset(Permission)


def test_editors_cannot_publish_and_reviewers_cannot_write() -> None:
    assert Permission.CONTENT_PUBLISH not in permissions_for([Role.CONTENT_EDITOR])
    assert Permission.CONTENT_WRITE not in permissions_for([Role.CONTENT_REVIEWER])


def test_permissions_combine_across_roles() -> None:
    combined = permissions_for([Role.CONTENT_EDITOR, Role.CONTENT_REVIEWER])
    assert {Permission.CONTENT_WRITE, Permission.CONTENT_PUBLISH} <= combined


def test_finance_handles_billing_and_reads_ai_cost() -> None:
    assert permissions_for([Role.FINANCE]) == {
        Permission.BILLING_READ,
        Permission.BILLING_MANAGE,
        Permission.PLANS_MANAGE,
        Permission.AI_READ_USAGE,
        Permission.ANALYTICS_READ,
    }


def test_every_role_is_mapped() -> None:
    assert set(ROLE_PERMISSIONS) == set(Role)
