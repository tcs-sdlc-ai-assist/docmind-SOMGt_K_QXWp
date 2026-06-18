from fastapi import APIRouter

router = APIRouter()


@router.get(
    "/",
    response_model=dict,
    status_code=200,
)
async def health_check() -> dict:
    return {
        "status": "ok",
        "service": "docmind-api",
        "version": "1.0.0",
    }
