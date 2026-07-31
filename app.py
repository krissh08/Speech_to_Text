from __future__ import annotations

import os
import shutil
import tempfile
import uuid
from pathlib import Path
from typing import Tuple

from flask import Flask, jsonify, render_template, request
from pydub import AudioSegment
from pydub.exceptions import CouldntDecodeError
from werkzeug.utils import secure_filename
import speech_recognition as sr


BASE_DIR = Path(__file__).resolve().parent

app = Flask(__name__)
app.config["UPLOAD_FOLDER"] = str(BASE_DIR / "uploads")
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16 MB
app.config["ALLOWED_EXTENSIONS"] = {"wav", "mp3", "flac", "ogg", "m4a", "webm"}

os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)


def find_executable(executable_name: str) -> str | None:
    """Locate an executable from PATH or common Windows install locations."""
    overrides = [
        os.getenv("FFMPEG_PATH"),
        os.getenv("FFPROBE_PATH"),
        os.getenv("PATH"),
    ]
    for candidate in overrides:
        if not candidate:
            continue
        if os.path.isfile(candidate):
            return candidate
        if os.path.isdir(candidate):
            full_path = os.path.join(candidate, executable_name)
            if os.path.isfile(full_path):
                return full_path

    resolved = shutil.which(executable_name)
    if resolved:
        return resolved

    common_paths = [
        os.path.join(os.getenv("ProgramFiles", ""), "ffmpeg", "bin", executable_name),
        os.path.join(os.getenv("ProgramFiles(x86)", ""), "ffmpeg", "bin", executable_name),
        os.path.expanduser(
            r"~\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-8.1.2-full_build\bin"
        )
        + os.sep
        + executable_name,
    ]
    for candidate in common_paths:
        if os.path.isfile(candidate):
            return candidate

    package_root = os.path.expanduser(r"~\AppData\Local\Microsoft\WinGet\Packages")
    if os.path.isdir(package_root):
        for root, _, files in os.walk(package_root):
            if executable_name in files:
                return os.path.join(root, executable_name)

    return None


def configure_audio_tools() -> None:
    """Ensure pydub uses an available FFmpeg binary for audio conversion."""
    ffmpeg_path = find_executable("ffmpeg.exe") or find_executable("ffmpeg")
    ffprobe_path = find_executable("ffprobe.exe") or find_executable("ffprobe")

    if ffmpeg_path:
        AudioSegment.converter = ffmpeg_path
        ffmpeg_dir = str(Path(ffmpeg_path).parent)
        os.environ["PATH"] = ffmpeg_dir + os.pathsep + os.environ.get("PATH", "")
    if ffprobe_path:
        AudioSegment.ffprobe = ffprobe_path


configure_audio_tools()


def allowed_file(filename: str) -> bool:
    """Validate whether the uploaded file has a supported extension."""
    if not filename:
        return False
    return "." in filename and filename.rsplit(".", 1)[1].lower() in app.config["ALLOWED_EXTENSIONS"]


def save_uploaded_file(uploaded_file) -> Tuple[Path | None, str | None]:
    """Store an uploaded audio file safely and return its path plus a friendly error message."""
    if uploaded_file is None or uploaded_file.filename == "":
        return None, "No audio file was selected. Please choose a valid audio file or record speech."

    if not allowed_file(uploaded_file.filename):
        return None, "Unsupported file type. Please upload a WAV, MP3, FLAC, OGG, M4A, or WEBM audio file."

    safe_name = secure_filename(uploaded_file.filename)
    if not safe_name:
        return None, "The uploaded file name was invalid. Please try another file."

    unique_name = f"{uuid.uuid4().hex}_{safe_name}"
    save_path = Path(app.config["UPLOAD_FOLDER"]) / unique_name

    try:
        uploaded_file.save(save_path)
    except Exception:
        return None, "The file could not be saved. Please try again."

    if save_path.stat().st_size == 0:
        save_path.unlink(missing_ok=True)
        return None, "The uploaded file is empty. Please choose a non-empty audio file."

    return save_path, None


def convert_audio_to_wav(input_path: Path) -> Path:
    """Convert audio to WAV format for consistent transcription processing."""
    if input_path.suffix.lower() == ".wav":
        return input_path

    temp_dir = Path(tempfile.mkdtemp(dir=app.config["UPLOAD_FOLDER"]))
    output_path = temp_dir / f"{input_path.stem}.wav"

    try:
        audio = AudioSegment.from_file(input_path)
        audio.export(output_path, format="wav")
    except CouldntDecodeError as exc:
        raise ValueError("The audio file appears to be corrupted or unreadable.") from exc
    except FileNotFoundError as exc:
        raise ValueError("Audio conversion requires ffmpeg. Please install ffmpeg and try again.") from exc
    except Exception as exc:
        raise ValueError("The audio could not be converted to a supported format.") from exc

    return output_path


def transcribe_audio(audio_path: Path) -> Tuple[str | None, str | None]:
    """Transcribe the provided audio file using Google Speech Recognition."""
    if not audio_path.exists():
        return None, "The audio file could not be found. Please try uploading it again."

    try:
        audio_segment = AudioSegment.from_file(audio_path)
        if len(audio_segment) < 500:
            return None, "The audio clip is too short to transcribe reliably."
    except CouldntDecodeError:
        return None, "The audio file appears to be corrupted. Please use a different file."
    except Exception:
        return None, "The file could not be processed. Please try another audio sample."

    try:
        wav_path = convert_audio_to_wav(audio_path)
        recognizer = sr.Recognizer()
        with sr.AudioFile(str(wav_path)) as source:
            audio_data = recognizer.record(source)

        transcript = recognizer.recognize_google(audio_data, language="en-US")
        return transcript, None
    except sr.UnknownValueError:
        return None, "No speech was detected in the audio. Please try a clearer recording."
    except sr.RequestError as exc:
        return None, f"The transcription service is unavailable right now: {exc}"
    except ValueError as exc:
        return None, str(exc)
    except Exception as exc:
        return None, f"Unable to transcribe the file right now: {exc}"


@app.route("/", methods=["GET"])
def index() -> str:
    """Render the home page."""
    return render_template("index.html")


@app.route("/transcribe", methods=["POST"])
def transcribe() -> tuple:
    """Handle upload or recording submission and return the transcription as JSON."""
    uploaded_file = request.files.get("audio")

    if uploaded_file is None or uploaded_file.filename == "":
        return jsonify({"success": False, "message": "Please upload an audio file or record your voice first."}), 400

    saved_path, save_error = save_uploaded_file(uploaded_file)
    if save_error:
        return jsonify({"success": False, "message": save_error}), 400

    transcript, error = transcribe_audio(saved_path)

    if saved_path and saved_path.exists():
        try:
            saved_path.unlink(missing_ok=True)
        except OSError:
            pass

    if error:
        return jsonify({"success": False, "message": error}), 400

    return jsonify({"success": True, "transcript": transcript}), 200


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
