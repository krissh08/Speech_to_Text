# Speech-to-Text Transcription using Python

## Introduction

This project is a production-style speech recognition web application built with Python and Flask. It allows users to upload an audio file or record a short voice message, process the audio, and display the transcribed text in a modern, responsive web interface.

## Objectives

- Convert spoken audio into readable text
- Support common audio formats such as WAV, MP3, and FLAC
- Provide a beginner-friendly web interface
- Handle errors gracefully with meaningful feedback
- Follow clean, modular Python development practices

## Features

- Audio upload support for WAV, MP3, FLAC, OGG, M4A, and WEBM
- Optional microphone recording for live speech capture
- Speech transcription using the Google Web Speech API
- Responsive and premium-looking interface
- Copy and download transcription features
- Friendly error handling for empty files, unsupported formats, and network issues

## Technologies Used

- Python 3.x
- Flask
- SpeechRecognition
- PyAudio
- pydub
- Werkzeug
- HTML5
- CSS3
- JavaScript

## Folder Structure

Speech_to_Text_Transcription/

- static/ - CSS and JavaScript assets
- templates/ - HTML templates
- uploads/ - Temporary uploaded audio files
- app.py - Main Flask application
- requirements.txt - Python dependencies
- README.md - Project documentation
- screenshots/ - UI screenshots placeholders

## Installation

1. Create a virtual environment (recommended):
   ```bash
   python -m venv venv
   source venv/bin/activate
   ```
   On Windows:
   ```bash
   venv\Scripts\activate
   ```

2. Install the dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Ensure that your system has a working microphone if you want to record audio.

4. Install ffmpeg if you plan to work with non-WAV audio files. This is often required by pydub for conversion.

## How to Run

Start the Flask application:

```bash
python app.py
```

Then open your browser and navigate to:

```text
http://127.0.0.1:5000/
```

## Supported Audio Formats

The application accepts the following formats:

- WAV
- MP3
- FLAC
- OGG
- M4A
- WEBM

## Project Workflow

1. User uploads or records an audio file.
2. The file is saved securely in the uploads directory.
3. The audio is validated and converted to WAV if required.
4. SpeechRecognition transcribes the file using Google Speech Recognition.
5. The result is displayed in the web interface.

## Screenshots

Screenshots can be added to the screenshots folder as the UI evolves.

## Future Enhancements

- Offline speech recognition
- Speaker identification
- Multi-language transcription
- Real-time live transcription
- Noise reduction
- Automatic punctuation
- Timestamp generation
- Speech summarization using AI
- Voice command detection
- Translation into multiple languages

## Author

Developed as a complete beginner-friendly, production-style machine learning project for speech transcription.
