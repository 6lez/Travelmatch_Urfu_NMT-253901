from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from .auth import get_db, require_role, user_out
from .models import User, HistoryEvent, utc_now_naive
from .schemas import ApprovalUpdate, RoleUpdate, StatusUpdate, UserRead

router=APIRouter(prefix="/admin", tags=["Administration"], dependencies=[Depends(require_role("ADMIN"))])
def row(db,id):
    u=db.get(User,id)
    if not u: raise HTTPException(404,{"code":"NOT_FOUND","message":"Пользователь не найден"})
    return u
def audit(db,u,action): db.add(HistoryEvent(entity="User",entity_id=u.id,action=action,after={"role":u.role,"is_active":u.is_active,"is_approved":u.is_approved},created_at=utc_now_naive()))
@router.get("/users",response_model=list[UserRead])
def users(db:Session=Depends(get_db),role:str|None=None,pending:bool|None=None,q:str|None=None,limit:int=Query(50,ge=1,le=100),offset:int=Query(0,ge=0)):
    s=select(User)
    if role:s=s.where(User.role==role)
    if pending is not None:s=s.where(User.is_approved.is_(not pending))
    if q:s=s.where(User.email.contains(q.strip(),autoescape=True))
    return [user_out(x) for x in db.scalars(s.order_by(User.id).offset(offset).limit(limit))]
@router.get("/users/pending",response_model=list[UserRead])
def pending(db:Session=Depends(get_db)): return [user_out(x) for x in db.scalars(select(User).where(User.is_approved.is_(False)).order_by(User.id))]
@router.get("/users/{user_id}",response_model=UserRead)
def one(user_id:int,db:Session=Depends(get_db)): return user_out(row(db,user_id))
@router.patch("/users/{user_id}/approval",response_model=UserRead)
def approval(user_id:int,data:ApprovalUpdate,db:Session=Depends(get_db)):
    u=row(db,user_id);u.is_approved=data.is_approved;audit(db,u,"approval_changed");db.commit();db.refresh(u);return user_out(u)
def last_admin(db,u,loses):
    if loses and u.role=="ADMIN" and db.scalar(select(func.count()).select_from(User).where(User.role=="ADMIN",User.is_active.is_(True)))<=1: raise HTTPException(409,{"code":"LAST_ADMIN_PROTECTED","message":"Нельзя изменить последнего активного администратора"})
@router.patch("/users/{user_id}/role",response_model=UserRead)
def role(user_id:int,data:RoleUpdate,db:Session=Depends(get_db)):
    u=row(db,user_id);last_admin(db,u,data.role!="ADMIN");u.role=data.role;audit(db,u,"role_changed");db.commit();db.refresh(u);return user_out(u)
@router.patch("/users/{user_id}/status",response_model=UserRead)
def status(user_id:int,data:StatusUpdate,db:Session=Depends(get_db)):
    u=row(db,user_id);last_admin(db,u,not data.is_active);u.is_active=data.is_active;audit(db,u,"status_changed");db.commit();db.refresh(u);return user_out(u)
