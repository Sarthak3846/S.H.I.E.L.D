from fastapi import APIRouter
from models.schemas import ChatRequest
from services.llm_service import ask_llm

router = APIRouter()

@router.post("/chat")
async def chat(request: ChatRequest):
    response = await ask_llm(
        request.message
    )
    return{
        "response": response
    }
