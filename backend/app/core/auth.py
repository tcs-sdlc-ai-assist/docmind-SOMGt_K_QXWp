import json
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel

from backend.app.core.config import get_settings

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

DEMO_USER_EMAIL = "demo@docmind.com"
DEMO_USER_PASSWORD = "demo123"
DEMO_USER_ID = "demo-user-001"
DEMO_WORKSPACE_ID = "demo-workspace-001"


class TokenData(BaseModel):
    user_id: str
    workspace_id: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


def create_access_token(user_id: str, workspace_id: str) -> str:
    settings = get_settings()
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    sub_data = json.dumps({"user_id": user_id, "workspace_id": workspace_id})
    to_encode = {
        "sub": sub_data,
        "exp": expire,
    }
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    return encoded_jwt


def decode_token(token: str) -> TokenData:
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        sub: str | None = payload.get("sub")
        if sub is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )
        sub_data = json.loads(sub)
        user_id = sub_data.get("user_id")
        workspace_id = sub_data.get("workspace_id")
        if user_id is None or workspace_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token payload",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return TokenData(user_id=user_id, workspace_id=workspace_id)
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
) -> TokenData:
    return decode_token(token)


def verify_demo_user(email: str, password: str) -> TokenResponse | None:
    if email == DEMO_USER_EMAIL and password == DEMO_USER_PASSWORD:
        access_token = create_access_token(
            user_id=DEMO_USER_ID,
            workspace_id=DEMO_WORKSPACE_ID,
        )
        return TokenResponse(access_token=access_token)
    return None
