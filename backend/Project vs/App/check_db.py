
from sqlalchemy import create_engine, inspect

from App.database import Base
from App import models

engine = create_engine("sqlite:///./test_travelmatch.db")

Base.metadata.create_all(bind=engine)

tables = inspect(engine).get_table_names()

print("Созданные таблицы:")

for table in tables:
    print(table)

print("Всего таблиц:", len(tables))

engine.dispose()
