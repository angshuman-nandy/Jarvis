from pathlib import Path
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])

VOICES = [
    "alloy",
    "ash",
    "ballad",
    "coral",
    "echo",
    "fable",
    "onyx",
    "nova",
    "sage",
    "shimmer",
]

TEST_TEXT = """
Good evening, Sir.
All systems are operational.
Your calendar is clear, the weather is pleasant,
and your coffee is ready.
How may I assist you today?
"""

OUTPUT_DIR = Path("voice_samples")
OUTPUT_DIR.mkdir(exist_ok=True)

for voice in VOICES:
    print(f"Generating sample for voice: {voice}")

    output_file = OUTPUT_DIR / f"{voice}.mp3"

    with client.audio.speech.with_streaming_response.create(
        model="gpt-4o-mini-tts",
        voice=voice,
        input=TEST_TEXT,
    ) as response:
        response.stream_to_file(output_file)

    print(f"Saved to {output_file}")

print("\nDone. Listen to the files in the voice_samples folder.")
