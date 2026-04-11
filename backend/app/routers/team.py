from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import User
from app.schemas import TeamMemberOut

router = APIRouter(prefix="/team", tags=["team"])


@router.get("/members", response_model=list[TeamMemberOut])
def list_team_members(
    db: Annotated[Session, Depends(get_db)],
    current: Annotated[User, Depends(get_current_user)],
) -> list[User]:
    if current.role == "manager":
        rows = db.execute(select(User).where(User.manager_id == current.id).order_by(User.name)).scalars().all()
        return list(rows)
    if current.manager_id is not None:
        mgr = db.get(User, current.manager_id)
        return [mgr] if mgr else []
    return []
