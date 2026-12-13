"""Establish the migration baseline before adding domain tables."""

revision: str = "0001_baseline"
down_revision: str | None = None
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    """Record the initial Alembic revision."""


def downgrade() -> None:
    """Remove the initial revision from the migration history."""
