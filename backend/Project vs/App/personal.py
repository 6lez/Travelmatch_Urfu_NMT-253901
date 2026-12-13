from fastapi import APIRouter,Depends,HTTPException,Query
from pydantic import BaseModel,Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from .auth import current_user,get_db,now
from .models import Collection,CollectionItem,Notification,SavedVariant,TripOption,User
from .trips import request_or_404

router=APIRouter(tags=["Personal data"])
class Ids(BaseModel): ids:list[int]=Field(min_length=1,max_length=100)
class CollectionIn(BaseModel): name:str=Field(min_length=1,max_length=120); note:str|None=Field(default=None,max_length=1000)
def collection(db,id,user):
 c=db.get(Collection,id)
 if not c: raise HTTPException(404,"Коллекция не найдена")
 if c.user_id!=user.id: raise HTTPException(403,"Нет доступа к чужой коллекции")
 return c
def option(db,request_id,option_id,user):
 request_or_404(db,request_id,user);o=db.get(TripOption,option_id)
 if not o or o.request_id!=request_id: raise HTTPException(404,"Вариант не найден")
 return o
@router.get("/notifications")
def notifications(unread:bool=False,limit:int=Query(50,ge=1,le=100),offset:int=0,db:Session=Depends(get_db),user:User=Depends(current_user)):
 s=select(Notification).where(Notification.user_id==user.id)
 if unread:s=s.where(Notification.read_at.is_(None))
 rows=db.scalars(s.order_by(Notification.created_at.desc()).offset(offset).limit(limit)).all()
 return {"items":[{"id":x.id,"title":x.title,"message":x.message,"type":x.type,"created_at":x.created_at,"read_at":x.read_at,"link":x.link,"request_id":x.request_id,"option_id":x.option_id} for x in rows],"unread_count":db.query(Notification).filter(Notification.user_id==user.id,Notification.read_at.is_(None)).count()}
@router.post("/notifications/read")
def read(data:Ids,db:Session=Depends(get_db),user:User=Depends(current_user)):
 for x in db.scalars(select(Notification).where(Notification.id.in_(data.ids),Notification.user_id==user.id)): x.read_at=now()
 db.commit();return {"status":"ok"}
@router.post("/notifications/read-all")
def readall(db:Session=Depends(get_db),user:User=Depends(current_user)):
 for x in db.scalars(select(Notification).where(Notification.user_id==user.id,Notification.read_at.is_(None))):x.read_at=now()
 db.commit();return {"status":"ok"}
@router.get("/collections")
def collections(db:Session=Depends(get_db),user:User=Depends(current_user)):
 return [{"id":c.id,"user_id":c.user_id,"name":c.name,"note":c.note,"created_at":c.created_at,"updated_at":c.updated_at,"option_ids":[i.option_id for i in db.scalars(select(CollectionItem).where(CollectionItem.collection_id==c.id))]} for c in db.scalars(select(Collection).where(Collection.user_id==user.id))]
@router.post("/collections",status_code=201)
def create_collection(data:CollectionIn,db:Session=Depends(get_db),user:User=Depends(current_user)):
 c=Collection(user_id=user.id,**data.model_dump());db.add(c);db.commit();db.refresh(c);return {"id":c.id,"name":c.name,"note":c.note,"option_ids":[]}
@router.patch("/collections/{id}")
def update_collection(id:int,data:CollectionIn,db:Session=Depends(get_db),user:User=Depends(current_user)):
 c=collection(db,id,user);c.name=data.name;c.note=data.note;db.commit();return {"id":c.id,"name":c.name,"note":c.note}
@router.delete("/collections/{id}",status_code=204)
def delete_collection(id:int,db:Session=Depends(get_db),user:User=Depends(current_user)): db.delete(collection(db,id,user));db.commit()
@router.post("/collections/{id}/variants/{option_id}",status_code=201)
def add_variant(id:int,option_id:int,request_id:int=Query(...,gt=0),db:Session=Depends(get_db),user:User=Depends(current_user)):
 c=collection(db,id,user);option(db,request_id,option_id,user)
 if db.scalar(select(CollectionItem.id).where(CollectionItem.collection_id==c.id,CollectionItem.option_id==option_id)):raise HTTPException(409,"Вариант уже добавлен")
 db.add(CollectionItem(collection_id=c.id,option_id=option_id));db.commit();return {"status":"added"}
@router.delete("/collections/{id}/variants/{option_id}",status_code=204)
def remove_variant(id:int,option_id:int,db:Session=Depends(get_db),user:User=Depends(current_user)):
 c=collection(db,id,user);item=db.scalar(select(CollectionItem).where(CollectionItem.collection_id==c.id,CollectionItem.option_id==option_id))
 if not item:raise HTTPException(404,"Вариант не найден в коллекции")
 db.delete(item);db.commit()
@router.get("/trip-requests/{request_id}/saved-variants")
def saved(request_id:int,db:Session=Depends(get_db),user:User=Depends(current_user)):
 request_or_404(db,request_id,user); return {"saved_variant_ids":[x.option_id for x in db.scalars(select(SavedVariant).join(TripOption,SavedVariant.option_id==TripOption.id).where(SavedVariant.user_id==user.id,TripOption.request_id==request_id))]}
@router.post("/trip-requests/{request_id}/saved-variants/{option_id}",status_code=201)
def save(request_id:int,option_id:int,db:Session=Depends(get_db),user:User=Depends(current_user)):
 option(db,request_id,option_id,user)
 if not db.scalar(select(SavedVariant.id).where(SavedVariant.user_id==user.id,SavedVariant.option_id==option_id)):db.add(SavedVariant(user_id=user.id,option_id=option_id));db.commit()
 return {"status":"saved"}
@router.delete("/trip-requests/{request_id}/saved-variants/{option_id}",status_code=204)
def unsave(request_id:int,option_id:int,db:Session=Depends(get_db),user:User=Depends(current_user)):
 option(db,request_id,option_id,user);x=db.scalar(select(SavedVariant).where(SavedVariant.user_id==user.id,SavedVariant.option_id==option_id))
 if x:db.delete(x);db.commit()
