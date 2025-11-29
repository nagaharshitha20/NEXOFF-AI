import queue
import sounddevice as sd
import sys
import json
from vosk import Model, KaldiRecognizer
import pyttsx3
import os
import re

class VoiceHandler:
    def __init__(self):
        # Initialize Vosk model
        model_path = "vosk-model-small-en-us-0.15"
        if not os.path.exists(model_path):
            print("Please download the Vosk model from https://alphacephei.com/vosk/models")
            print("and extract it to the project directory")
            sys.exit(1)
            
        self.model = Model(model_path)
        self.samplerate = 16000
        self.q = queue.Queue()
        
        # Initialize Text-to-Speech engine
        self.engine = pyttsx3.init()
        self.engine.setProperty('rate', 150)  # Speed
        self.engine.setProperty('volume', 1.0)  # Volume
        
        # Try to set a female voice if available
        voices = self.engine.getProperty('voices')
        if len(voices) > 1:
            self.engine.setProperty('voice', voices[1].id)

    def callback(self, indata, frames, time, status):
        if status:
            print(status, file=sys.stderr)
        self.q.put(bytes(indata))

    def listen_and_convert(self, timeout_seconds=5):
        recognizer = KaldiRecognizer(self.model, self.samplerate)
        print("Speak now (auto-stop)...")
        
        silence_timer = 0
        last_text = ""
        
        try:
            with sd.RawInputStream(samplerate=self.samplerate, blocksize=8000, dtype='int16',
                                 channels=1, callback=self.callback):
                while True:
                    data = self.q.get()
                    if recognizer.AcceptWaveform(data):
                        result = json.loads(recognizer.Result())
                        text = result.get("text", "").strip()
                        if text:
                            print(f"You said: {text}")
                            return text
                    else:
                        partial = json.loads(recognizer.PartialResult())
                        current_text = partial.get("partial", "").strip()
                        
                        if current_text:
                            last_text = current_text
                            silence_timer = 0
                        elif last_text:  # If we have text but no new input
                            silence_timer += 1
                        else:
                            silence_timer += 1

                        if silence_timer > timeout_seconds * 10:
                            if last_text:
                                print(f"Auto-stopped recording. Final text: {last_text}")
                                return last_text
                            print("Auto-stopped recording (no speech)")
                            return ""
        except Exception as e:
            print(f"Error during recording: {str(e)}", file=sys.stderr)
            return ""

    def speak(self, text):
        # Clean the text for TTS
        cleaned_text = re.sub(r'[^\x00-\x7F]+', '', text)  # Remove non-ASCII characters
        cleaned_text = re.sub(r'["""]', '"', cleaned_text)  # Replace fancy quotes
        cleaned_text = re.sub(r"['']", "'", cleaned_text)  # Replace fancy apostrophes
        cleaned_text = re.sub(r'[^\w\s.,!?-]', '', cleaned_text)  # Keep only basic punctuation
        
        try:
            self.engine.say(cleaned_text)
            self.engine.runAndWait()
        except Exception as e:
            print(f"Error in text-to-speech: {str(e)}")

if __name__ == "__main__":
    # Test the voice handler
    handler = VoiceHandler()
    text = handler.listen_and_convert()
    if text:
        print(f"Final recognized text: {text}")
        handler.speak(f"You said: {text}") 