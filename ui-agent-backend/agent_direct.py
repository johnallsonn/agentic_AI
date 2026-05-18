import asyncio
import json
import logging
import os
from typing import Optional, Any
from dotenv import load_dotenv

from livekit import agents, rtc
from livekit.agents import llm
from livekit.agents.voice import Agent, AgentSession
from livekit.agents.worker import AgentServer

# LiveKit Plugins
from livekit.plugins import openai, deepgram, silero, noise_cancellation

# Load prompt instructions
from prompts import AGENT_INSTRUCTION, SESSION_INSTRUCTION
from shared_tools import VoiceAIUnifiedTools

load_dotenv(".env")
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# GLOBAL CONSTANTS
# ---------------------------------------------------------------------------
OPENAI_MODEL = "gpt-4o-mini"

# ---------------------------------------------------------------------------
# Custom Agent Class
# ---------------------------------------------------------------------------
class NexusAgent(Agent):
    def __init__(self):
        super().__init__(
            instructions=f"{AGENT_INSTRUCTION}\n{SESSION_INSTRUCTION}"
        )

# ---------------------------------------------------------------------------
# Main Entry Point
# ---------------------------------------------------------------------------
server = AgentServer()

@server.rtc_session()
async def my_agent(ctx: agents.JobContext) -> None:
    logger.info("Agent session started for room %s", ctx.room.name)

    # 1. OpenAI LLM Configuration 
    openai_llm = openai.LLM(
        api_key=os.getenv("OPENAI_API_KEY"),
        model=OPENAI_MODEL,
        temperature=0.7
    )

    # In 1.4.6, we use find_function_tools to extract tools from an object
    orchestrator = VoiceAIUnifiedTools(ctx.room)
    ui_tools = llm.find_function_tools(orchestrator)

    # 3. Agent Session
    session = AgentSession(
        stt=deepgram.STT(model="nova-3", language="en-IN"),
        llm=openai_llm,
        tts=deepgram.TTS(model="aura-asteria-en"),
        vad=silero.VAD.load(),
        tools=ui_tools,
        allow_interruptions=True,
    )

    # 4. Handle Transcription Events for Frontend Logs
    @session.on("user_input_transcribed")
    def _on_transcript(ev: agents.voice.UserInputTranscribedEvent):
        if ev.transcript:
            text = ev.transcript.strip()
            logger.info(f"User Transcribed: {text}") # Debug log
            async def _send():
                try:
                    payload = json.dumps({
                        "type": "transcription",
                        "text": text,
                        "is_final": True
                    })
                    if ctx.room.local_participant:
                        await ctx.room.local_participant.publish_data(
                            payload=payload.encode("utf-8"),
                            topic="lk.transcription"
                        )
                except Exception: pass
            asyncio.create_task(_send())

    # 4b. Listen for UI State Updates from Frontend
    last_state_cache = {"page": "", "uploading": False, "analyzing": False, "completed": -1}

    @ctx.room.on("data_received")
    def on_data_received(data: rtc.DataPacket):
        async def _process_data():
            nonlocal last_state_cache
            if data.participant:
                try:
                    payload = json.loads(data.data.decode("utf-8"))
                    if payload.get("type") == "ui_state":
                        page = payload.get("page", "dashboard")
                        is_uploading = payload.get("is_uploading", False)
                        is_analyzing = payload.get("is_analyzing", False)
                        completed = payload.get("completedCount", 0)
                        
                        # Optimization: Only update instructions if state actually changed
                        if (page != last_state_cache["page"] or 
                            is_uploading != last_state_cache["uploading"] or 
                            is_analyzing != last_state_cache["analyzing"] or 
                            completed != last_state_cache["completed"]):
                            
                            last_state_cache.update({
                                "page": page, "uploading": is_uploading, 
                                "analyzing": is_analyzing, "completed": completed
                            })
                            
                            state_context = f"\n[SCREEN STATE]: Current Page: {page}. Uploading: {is_uploading}. Analyzing: {is_analyzing}. Completed Papers: {completed}."
                            new_instr = f"{AGENT_INSTRUCTION}\n{SESSION_INSTRUCTION}\n{state_context}"
                            
                            logger.info(f"UI State Changed -> Updating Agent Context ({page})")
                            await session.current_agent.update_instructions(new_instr)
                    
                    elif payload.get("type") == "system_alert":
                        alert_msg = payload.get("message", "")
                        # Add as a system observation in the instructions
                        alert_context = f"\n[SYSTEM NOTIFICATION]: {alert_msg}"
                        new_instr = f"{AGENT_INSTRUCTION}\n{SESSION_INSTRUCTION}\n{alert_context}"
                        await session.current_agent.update_instructions(new_instr)
                        
                        # Force the agent to acknowledge the system event IMMEDIATELY using Express Voice (No LLM delay)
                        if "uploaded successfully" in alert_msg.lower():
                            # Let the LLM handle success naturally to sound more human
                            session.generate_reply(user_input=f"System Notification: {alert_msg}")
                        else:
                            # Use Direct TTS for immediate actions like 'Uploading...'
                            session.current_agent.say(alert_msg)
                        
                except Exception as e:
                    logger.error(f"Error parsing UI state: {e}")
        
        asyncio.create_task(_process_data())

    # 5. Start Session
    logger.info("Starting Agent Session .")
    await session.start(agent=NexusAgent(), room=ctx.room)

    # 6. Initial Welcome Speech
    session.generate_reply(user_input="Hello,how can i help you?")

    logger.info("Agent is live and streaming audio back to the web!")

if __name__ == "__main__":
    agents.cli.run_app(server)
