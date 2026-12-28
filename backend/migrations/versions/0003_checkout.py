"""Track cart quotes, delivery contacts and idempotent checkout."""

import sqlalchemy as sa
from alembic import op

revision: str = "0003_checkout"
down_revision: str | None = "0002_phase_two"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.add_column(
        "carts", sa.Column("revision", sa.BigInteger(), nullable=False, server_default="0")
    )
    op.add_column("orders", sa.Column("recipient_name", sa.String(100)))
    op.add_column("orders", sa.Column("phone", sa.String(16)))
    op.add_column("orders", sa.Column("city", sa.String(100)))
    op.add_column("orders", sa.Column("checkout_key", sa.Uuid()))
    op.add_column("orders", sa.Column("checkout_fingerprint", sa.String(64)))
    op.create_unique_constraint(
        "uq_orders_user_checkout_key", "orders", ["user_id", "checkout_key"]
    )
    op.drop_constraint("ck_orders_total", "orders", type_="check")
    op.alter_column("orders", "total", type_=sa.Numeric(24, 2), existing_type=sa.Numeric(12, 2))
    op.create_check_constraint(
        "ck_orders_total", "orders", "total BETWEEN 0 AND 9999999999999999999999.99"
    )


def downgrade() -> None:
    op.drop_constraint("ck_orders_total", "orders", type_="check")
    op.alter_column("orders", "total", type_=sa.Numeric(12, 2), existing_type=sa.Numeric(24, 2))
    op.create_check_constraint("ck_orders_total", "orders", "total BETWEEN 0 AND 9999999999.99")
    op.drop_constraint("uq_orders_user_checkout_key", "orders", type_="unique")
    for name in ("checkout_fingerprint", "checkout_key", "city", "phone", "recipient_name"):
        op.drop_column("orders", name)
    op.drop_column("carts", "revision")
