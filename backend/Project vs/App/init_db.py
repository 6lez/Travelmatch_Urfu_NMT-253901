from .database import Base, engine
from . import models

def init_db():
    Base.metadata.create_all(bind=engine)
    print("База данных TravelMatch создана")

if __name__ == "__main__":
    init_db()
