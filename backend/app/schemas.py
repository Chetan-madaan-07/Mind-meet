import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    account_type: Literal["manager", "employee"] = "employee"
    manager_email: EmailStr | None = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    name: str
    plan: str
    created_at: datetime
    role: str
    manager_id: uuid.UUID | None

    model_config = {"from_attributes": True}


class TeamMemberOut(BaseModel):
    id: uuid.UUID
    email: str
    name: str
    role: str

    model_config = {"from_attributes": True}


class CreateCallBody(BaseModel):
    invited_user_ids: list[uuid.UUID] = Field(default_factory=list)
    title: str | None = Field(default="Voice call", max_length=200)


class CallRoomOut(BaseModel):
    id: uuid.UUID
    title: str
    created_by: uuid.UUID
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class InvitationOut(BaseModel):
    id: uuid.UUID
    room: CallRoomOut
    host: TeamMemberOut
    status: str
