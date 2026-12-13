"""add authentication tables without touching travel tables

Revision ID: 20261209_01
Revises:
Create Date: 2026-12-09
"""
from alembic import op
import sqlalchemy as sa

revision = "20261209_01"
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    op.create_table("users", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("email", sa.String(320), nullable=False), sa.Column("password_hash", sa.String(512), nullable=False), sa.Column("first_name", sa.String(100), nullable=False), sa.Column("last_name", sa.String(100), nullable=False), sa.Column("middle_name", sa.String(100)), sa.Column("department", sa.String(150)), sa.Column("position", sa.String(150)), sa.Column("role", sa.String(30), nullable=False, server_default="EMPLOYEE"), sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("1")), sa.Column("email_verified", sa.Boolean(), nullable=False, server_default=sa.text("0")), sa.Column("is_approved", sa.Boolean(), nullable=False, server_default=sa.text("0")), sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")), sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")), sa.CheckConstraint("role IN ('EMPLOYEE','MANAGER','TRAVEL_MANAGER')"), sa.UniqueConstraint("email"))
    op.create_index("ix_users_email", "users", ["email"])
    op.create_table("refresh_sessions", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("token_hash", sa.String(64), nullable=False), sa.Column("expires_at", sa.DateTime(), nullable=False), sa.Column("revoked_at", sa.DateTime()), sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")))
    op.create_index("ix_refresh_sessions_user_id", "refresh_sessions", ["user_id"])
    op.create_index("idx_refresh_sessions_token_hash", "refresh_sessions", ["token_hash"], unique=True)
    op.create_table("one_time_tokens", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("purpose", sa.String(30), nullable=False), sa.Column("token_hash", sa.String(64), nullable=False), sa.Column("expires_at", sa.DateTime(), nullable=False), sa.Column("used_at", sa.DateTime()), sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")), sa.CheckConstraint("purpose IN ('verify_email','reset_password')"))
    op.create_index("ix_one_time_tokens_user_id", "one_time_tokens", ["user_id"])
    op.create_index("idx_one_time_tokens_hash", "one_time_tokens", ["token_hash"], unique=True)

def downgrade():
    # Intentional no-op: auth migrations are additive and production data must not be dropped by downgrade.
    pass
