"""record who created a trip request without changing existing owners"""
from alembic import op
import sqlalchemy as sa
revision="20261210_06"; down_revision="20261209_05"; branch_labels=None; depends_on=None
def upgrade():
    # Fresh installations create the trip tables with both FKs during seed.
    if not sa.inspect(op.get_bind()).has_table("Запроспоездки"):
        return
    with op.batch_alter_table("Запроспоездки") as batch:
        batch.add_column(sa.Column("created_by_id",sa.Integer(),nullable=True))
        batch.create_foreign_key("fk_trip_request_creator","users",["created_by_id"],["id"],ondelete="SET NULL")
        batch.create_index("idx_trip_request_creator",["created_by_id"])
def downgrade(): pass
