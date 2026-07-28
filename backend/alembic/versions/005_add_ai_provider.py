"""add ai_provider, rename openai_api_key_encrypted to ai_api_key_encrypted

Revision ID: 005
Revises: 004
Create Date: 2026-07-28
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "005"
down_revision: Union[str, None] = "004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("ai_provider", sa.String(), nullable=False, server_default="openai"),
    )
    op.alter_column("users", "openai_api_key_encrypted", new_column_name="ai_api_key_encrypted")


def downgrade() -> None:
    op.alter_column("users", "ai_api_key_encrypted", new_column_name="openai_api_key_encrypted")
    op.drop_column("users", "ai_provider")
