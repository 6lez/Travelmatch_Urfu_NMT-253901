"""add nullable trip request owner without rewriting existing records"""
from alembic import op
import sqlalchemy as sa

revision = "20261209_02"
down_revision = "20261209_01"
branch_labels = None
depends_on = None

def upgrade():
    if not sa.inspect(op.get_bind()).has_table("Запроспоездки"):
        return
    with op.batch_alter_table("Запроспоездки", table_args=(
        sa.CheckConstraint("Дата_окончания > Дата_начала"),
        sa.CheckConstraint("Количество_участников BETWEEN 1 AND 100"),
        sa.CheckConstraint("Максимальный_бюджет IS NULL OR Максимальный_бюджет >= 0"),
        sa.CheckConstraint("Формат_отдыха IN ('active','relaxed','mixed')"),
    )) as batch:
        batch.add_column(sa.Column("owner_id", sa.Integer(), nullable=True))
        batch.create_foreign_key("fk_trip_request_owner", "users", ["owner_id"], ["id"], ondelete="SET NULL")
        batch.create_index("idx_trip_request_owner", ["owner_id"])

def downgrade():
    # Do not drop user-linked production data automatically.
    pass
