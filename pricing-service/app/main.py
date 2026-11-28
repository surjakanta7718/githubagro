from datetime import datetime
from decimal import Decimal
from typing import Literal
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from .engine import calculate, PricingError

app = FastAPI(title="AgroConnect Pricing Engine", version="1.0.0")

class Observation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    marketId: str = Field(min_length=1, max_length=120)
    observedAt: datetime
    price: Decimal
    unit: Literal["kg", "quintal", "tonne"]
    distanceKm: Decimal

class Preview(BaseModel):
    model_config = ConfigDict(extra="forbid")
    quantityKg: Decimal
    actualMoisturePct: Decimal
    referenceMoisturePct: Decimal
    actualForeignMatterPct: Decimal
    referenceForeignMatterPct: Decimal
    maxMoisturePct: Decimal
    maxForeignMatterPct: Decimal
    observations: list[Observation] = Field(min_length=3, max_length=500)

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/v1/preview")
def preview(data: Preview):
    try:
        return calculate(data.model_dump(mode="json"))
    except PricingError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None
