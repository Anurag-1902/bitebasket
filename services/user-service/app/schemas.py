"""Request and response contracts for the user service.

These Pydantic models are what FastAPI turns into the OpenAPI document at
/docs, so this file is effectively the published interface of the service.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

Role = Literal["CUSTOMER", "ADMIN"]


# ----------------------------- auth -----------------------------
class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120, examples=["Ananya Rao"])
    email: EmailStr = Field(examples=["ananya@example.com"])
    phone: str | None = Field(default=None, max_length=20, examples=["9845012345"])
    password: str = Field(min_length=6, max_length=72, examples=["bitebasket"])


class LoginRequest(BaseModel):
    email: EmailStr = Field(examples=["ananya@example.com"])
    password: str = Field(examples=["bitebasket"])


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: EmailStr
    phone: str | None
    role: Role
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=20)


# --------------------------- addresses ---------------------------
class AddressIn(BaseModel):
    label: str = Field(max_length=40, examples=["Home"])
    line1: str = Field(max_length=200, examples=["14, 3rd Cross, Jayanagar 4th Block"])
    landmark: str | None = Field(default=None, max_length=120, examples=["Near Cool Joint"])
    city: str = Field(default="Bengaluru", max_length=80)
    pincode: str = Field(max_length=10, examples=["560011"])
    is_default: bool = False


class AddressOut(AddressIn):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    created_at: datetime


# ----------------------------- admin -----------------------------
class UserStats(BaseModel):
    total_customers: int
    total_admins: int
    customers_this_week: int
