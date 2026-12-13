from pydantic import BaseModel


class ChatStubResponse(BaseModel):
    prompt: str
    reply: str
    is_stub: bool = True
