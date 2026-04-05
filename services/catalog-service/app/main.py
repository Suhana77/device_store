from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

PRODUCTS = [
    {
        "id": "iphone",
        "name": "iPhone",
        "category": "phone",
        "description": "Apple smartphone",
    },
    {
        "id": "windows_phone",
        "name": "Windows Phone",
        "category": "phone",
        "description": "Windows-based smartphone",
    },
    {
        "id": "macbook",
        "name": "MacBook",
        "category": "laptop",
        "description": "Apple laptop",
    },
    {
        "id": "windows_laptop",
        "name": "Windows Laptop",
        "category": "laptop",
        "description": "Windows laptop",
    },
]

app = FastAPI(title="Catalog Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Product(BaseModel):
    id: str
    name: str
    category: str
    description: str


@app.get("/health")
def health():
    return {"status": "ok", "service": "catalog"}


@app.get("/products", response_model=list[Product])
def list_products():
    return PRODUCTS
