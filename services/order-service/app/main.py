import os
import uuid
from datetime import datetime, timezone
from typing import Annotated

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from jose import JWTError, jwt
from pydantic import BaseModel, Field

JWT_SECRET = os.environ.get("JWT_SECRET", "dev-secret-change-me")
JWT_ALGORITHM = os.environ.get("JWT_ALGORITHM", "HS256")
CATALOG_URL = os.environ.get("CATALOG_URL", "http://catalog-service:8000").rstrip("/")

# user_id -> list of orders (newest last)
orders_by_user: dict[str, list[dict]] = {}

app = FastAPI(title="Order Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class CheckoutBody(BaseModel):
    product_ids: list[str] = Field(
        ...,
        description="One or more catalog product ids",
        min_length=1,
    )


class OrderLine(BaseModel):
    product_id: str
    name: str
    category: str


class OrderResponse(BaseModel):
    order_id: str
    user_id: str
    items: list[OrderLine]
    created_at: str


def get_bearer_user_id(authorization: Annotated[str | None, Header()] = None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        return str(user_id)
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")


async def fetch_catalog_products() -> list[dict]:
    async with httpx.AsyncClient(timeout=10.0) as client:
        r = await client.get(f"{CATALOG_URL}/products")
        r.raise_for_status()
        return r.json()


@app.get("/health")
def health():
    return {"status": "ok", "service": "order"}


@app.post("/checkout", response_model=OrderResponse)
async def checkout(
    body: CheckoutBody,
    user_id: str = Depends(get_bearer_user_id),
):
    catalog = await fetch_catalog_products()
    by_id = {p["id"]: p for p in catalog}
    lines: list[OrderLine] = []
    seen: set[str] = set()
    for pid in body.product_ids:
        if pid in seen:
            continue
        seen.add(pid)
        p = by_id.get(pid)
        if not p:
            raise HTTPException(
                status_code=400,
                detail=f"Unknown product id: {pid}",
            )
        lines.append(
            OrderLine(
                product_id=p["id"],
                name=p["name"],
                category=p["category"],
            )
        )

    order_id = str(uuid.uuid4())
    created = datetime.now(timezone.utc).isoformat()
    order = {
        "order_id": order_id,
        "user_id": user_id,
        "items": [line.model_dump() for line in lines],
        "created_at": created,
    }
    orders_by_user.setdefault(user_id, []).append(order)

    return OrderResponse(
        order_id=order_id,
        user_id=user_id,
        items=lines,
        created_at=created,
    )


@app.get("/orders", response_model=list[OrderResponse])
def my_orders(user_id: str = Depends(get_bearer_user_id)):
    raw = orders_by_user.get(user_id, [])
    out: list[OrderResponse] = []
    for o in raw:
        out.append(
            OrderResponse(
                order_id=o["order_id"],
                user_id=o["user_id"],
                items=[OrderLine(**i) for i in o["items"]],
                created_at=o["created_at"],
            )
        )
    return out
