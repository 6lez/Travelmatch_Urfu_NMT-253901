from fastapi.encoders import jsonable_encoder
from sqlalchemy import inspect
from .models import HistoryEvent

def snapshot(row):
    return jsonable_encoder({attr.key: getattr(row, attr.key)
                             for attr in inspect(type(row)).column_attrs})

def record(db, entity, entity_id, action, before=None, after=None, request_id=None):
    db.add(HistoryEvent(entity=entity, entity_id=entity_id, action=action,
                        before=before, after=after, request_id=request_id))
