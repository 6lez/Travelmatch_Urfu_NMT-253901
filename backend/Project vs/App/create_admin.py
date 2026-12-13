"""Bootstrap exactly one administrator; never promotes an existing account."""
import getpass, os
from sqlalchemy import select
from .database import Base, engine, SessionLocal
from .models import User
from .auth import normalized_email, password_hasher

def main():
    Base.metadata.create_all(bind=engine)
    email=os.getenv("INITIAL_ADMIN_EMAIL") or input("Initial admin email: ").strip()
    password=os.getenv("INITIAL_ADMIN_PASSWORD") or getpass.getpass("Initial admin password: ")
    if len(password)<12: raise RuntimeError("Пароль должен содержать минимум 12 символов")
    email=normalized_email(email)
    with SessionLocal() as db:
        if db.scalar(select(User.id).where(User.email==email)) is not None:
            raise RuntimeError("Пользователь уже существует: повышение прав этой командой запрещено")
        if db.scalar(select(User.id).where(User.role=="ADMIN").limit(1)) is not None:
            raise RuntimeError("Администратор уже существует; используйте защищённый admin API")
        db.add(User(email=email,password_hash=password_hasher.hash(password),first_name="Administrator",last_name="TravelMatch",middle_name=None,department=None,position="Administrator",role="ADMIN",is_active=True,email_verified=True,is_approved=True));db.commit()
    print("Initial administrator created.")
if __name__=="__main__": main()
