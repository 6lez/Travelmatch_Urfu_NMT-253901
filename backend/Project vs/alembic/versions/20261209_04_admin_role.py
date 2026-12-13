from alembic import op
import sqlalchemy as sa
revision="20261209_04"; down_revision="20261209_03"; branch_labels=None; depends_on=None
def upgrade():
    with op.batch_alter_table("users", recreate="always", table_args=(sa.CheckConstraint("role IN ('EMPLOYEE','MANAGER','TRAVEL_MANAGER','ADMIN')",name="ck_users_role"),)):
        pass
def downgrade(): pass
