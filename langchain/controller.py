from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from main import conversation, suggestion_chain

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatRequest(BaseModel):
    message: str


GREETINGS = {
    "hi", "hello", "hey",
    "good morning", "good afternoon", "good evening"
}


@app.post("/chat")
def chat(req: ChatRequest):
    user_message = req.message.strip().lower()
    print(user_message)

    bot_response = conversation.predict(input=req.message)

    # 🚫 No suggestions for greetings
    if user_message in GREETINGS:
        return {
            "user": req.message,
            "bot": bot_response,
            "suggestions": []
        }

    suggestions_raw = suggestion_chain.predict(
        chat_history=conversation.memory.buffer
    )

    suggestions = [
        line.strip()
        for line in suggestions_raw.split("\n")
        if line.strip()
    ]

    return {
        "user": req.message,
        "bot": bot_response,
        "suggestions": suggestions[:3]
    }
