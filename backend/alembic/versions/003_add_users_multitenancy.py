"""add users, password reset codes, and multi-tenancy

Revision ID: 003
Revises: 002
Create Date: 2026-07-28
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "003"
down_revision: Union[str, None] = "002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("email", sa.String(), unique=True, nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("openai_api_key_encrypted", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_users_email", "users", ["email"])

    op.create_table(
        "password_reset_codes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("code_hash", sa.Text(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_password_reset_codes_user_id", "password_reset_codes", ["user_id"])

    op.add_column("events", sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_events_user_id", "events", "users", ["user_id"], ["id"], ondelete="CASCADE",
    )
    op.create_index("ix_events_user_id", "events", ["user_id"])

    op.add_column("contacts", sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_contacts_user_id", "contacts", "users", ["user_id"], ["id"], ondelete="CASCADE",
    )
    op.create_index("ix_contacts_user_id", "contacts", ["user_id"])

    op.drop_constraint("contacts_email_key", "contacts", type_="unique")
    op.create_unique_constraint(
        "uq_contacts_user_id_email", "contacts", ["user_id", "email"],
    )


def downgrade() -> None:
    op.drop_constraint("uq_contacts_user_id_email", "contacts", type_="unique")
    op.create_unique_constraint("contacts_email_key", "contacts", ["email"])

    op.drop_index("ix_contacts_user_id", table_name="contacts")
    op.drop_constraint("fk_contacts_user_id", "contacts", type_="foreignkey")
    op.drop_column("contacts", "user_id")

    op.drop_index("ix_events_user_id", table_name="events")
    op.drop_constraint("fk_events_user_id", "events", type_="foreignkey")
    op.drop_column("events", "user_id")

    op.drop_index("ix_password_reset_codes_user_id", table_name="password_reset_codes")
    op.drop_table("password_reset_codes")

    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
