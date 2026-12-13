"""restore SQLite trip constraints after an additive batch migration"""
from alembic import op
import sqlalchemy as sa

revision = "20261209_03"
down_revision = "20261209_02"
branch_labels = None
depends_on = None

def upgrade():
    if not sa.inspect(op.get_bind()).has_table("Запроспоездки"):
        return
    # SQLite needs table recreation to add CHECK constraints. It preserves rows.
    with op.batch_alter_table("Запроспоездки", recreate="always", table_args=(
        sa.CheckConstraint("Дата_окончания > Дата_начала", name="ck_trip_dates"),
        sa.CheckConstraint("Количество_участников BETWEEN 1 AND 100", name="ck_trip_participants"),
        sa.CheckConstraint("Максимальный_бюджет IS NULL OR Максимальный_бюджет >= 0", name="ck_trip_budget"),
        sa.CheckConstraint("Формат_отдыха IN ('active','relaxed','mixed')", name="ck_trip_style"),
    )):
        pass

def downgrade():
    pass
