from fastapi import APIRouter, Query
from database import get_recent_logs, get_stats

router = APIRouter()


@router.get("/logs")
async def recent_logs(limit: int = Query(default=20, le=100)):
    rows = await get_recent_logs(limit)
    return {"logs": rows, "count": len(rows)}


@router.get("/stats")
async def aggregate_stats():
    return await get_stats()