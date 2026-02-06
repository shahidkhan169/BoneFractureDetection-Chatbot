import os
from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langchain_classic.memory import ConversationBufferMemory
from langchain_classic.chains import ConversationChain, LLMChain
from system_message import SYSTEM_PROMPT_MODEL1, SUGGESTION_PROMPT

load_dotenv()

llm = ChatGroq(
    groq_api_key=os.getenv("GROQ_API_KEY"),
    model="llama-3.1-8b-instant",
    temperature=0.7,
)

memory = ConversationBufferMemory()

conversation = ConversationChain(
    llm=llm,
    memory=memory,
    prompt=SYSTEM_PROMPT_MODEL1,
)

suggestion_chain = LLMChain(
    llm=llm,
    prompt=SUGGESTION_PROMPT,
)
