const form = document.getElementById('transcription-form');
const fileInput = document.getElementById('audio-file');
const dropZone = document.getElementById('drop-zone');
const selectedFileName = document.getElementById('selected-file-name');
const statusMessage = document.getElementById('status-message');
const transcribeButton = document.getElementById('transcribe-button');
const recordButton = document.getElementById('record-button');
const browseButton = document.getElementById('browse-button');
const resetButton = document.getElementById('reset-button');
const output = document.getElementById('transcription-output');
const copyButton = document.getElementById('copy-button');
const downloadButton = document.getElementById('download-button');

let recorder = null;
let recordedChunks = [];
let activeStream = null;
let isRecording = false;
let pendingFile = null;
let recognition = null;
let liveTranscriptBuffer = '';
let recognitionRestartTimer = null;

function showStatus(message, type = 'info') {
  statusMessage.textContent = message;
  statusMessage.className = 'status-message';
  if (type === 'success') {
    statusMessage.classList.add('success');
  } else if (type === 'error') {
    statusMessage.classList.add('error');
  }
}

function setProcessing(isBusy) {
  transcribeButton.disabled = isBusy;
  recordButton.disabled = isBusy;
  browseButton.disabled = isBusy;
  resetButton.disabled = isBusy;
  transcribeButton.innerHTML = isBusy
    ? '<span class="spinner"></span>Processing'
    : 'Transcribe Audio';
}

function setSelectedFile(file, label) {
  pendingFile = file;
  selectedFileName.textContent = label;
}

function stopRecognition() {
  if (recognitionRestartTimer) {
    clearTimeout(recognitionRestartTimer);
    recognitionRestartTimer = null;
  }
  if (recognition) {
    recognition.stop();
    recognition = null;
  }
}

function resetState() {
  form.reset();
  pendingFile = null;
  selectedFileName.textContent = 'No file selected';
  output.value = '';
  showStatus('Choose an audio file or record a short message to begin.');
  recordButton.textContent = 'Start Live Speech';
  isRecording = false;
  stopRecognition();
  if (recorder && recorder.state !== 'inactive') {
    recorder.stop();
  }
  if (activeStream) {
    activeStream.getTracks().forEach((track) => track.stop());
    activeStream = null;
  }
  recorder = null;
  recordedChunks = [];
  liveTranscriptBuffer = '';
}

browseButton.addEventListener('click', () => {
  fileInput.click();
});

fileInput.addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (!file) return;
  setSelectedFile(file, file.name);
  showStatus(`Selected file: ${file.name}`);
});

['dragenter', 'dragover'].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add('dragover');
  });
});

['dragleave', 'dragend', 'drop'].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove('dragover');
  });
});

dropZone.addEventListener('drop', (event) => {
  const file = event.dataTransfer.files[0];
  if (!file) return;
  fileInput.files = event.dataTransfer.files;
  setSelectedFile(file, file.name);
  showStatus(`Selected file: ${file.name}`);
});

recordButton.addEventListener('click', async () => {
  if (isRecording) {
    stopRecognition();
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    return;
  }

  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognitionCtor) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch (error) {
      showStatus('Microphone access was denied or is unavailable. Please allow permission and try again.', 'error');
      return;
    }

    recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'en-US';
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      isRecording = true;
      recordButton.textContent = 'Stop Listening';
      showStatus('Listening... Speak now and your text will appear here.');
    };

    recognition.onresult = (event) => {
      let interimText = '';
      let finalText = '';

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0].transcript.trim();
        if (result.isFinal) {
          finalText += `${transcript} `;
        } else {
          interimText += `${transcript} `;
        }
      }

      if (finalText) {
        liveTranscriptBuffer = `${liveTranscriptBuffer} ${finalText}`.trim();
        output.value = liveTranscriptBuffer;
        showStatus('Live transcription updated.', 'success');
      }

      if (interimText) {
        showStatus(`Listening... ${interimText.trim()}`);
      }
    };

    recognition.onerror = (event) => {
      const errorMessage = event.error || 'unknown';
      if (errorMessage === 'not-allowed' || errorMessage === 'service-not-allowed' || errorMessage === 'audio-capture') {
        showStatus('Microphone permission is blocked by the browser. Please allow mic access in your browser and refresh the page.', 'error');
      } else if (errorMessage === 'no-speech' || errorMessage === 'aborted') {
        showStatus('No speech was detected yet. Please try again.', 'error');
      } else {
        showStatus(`Speech recognition error: ${errorMessage}`, 'error');
      }

      isRecording = false;
      recordButton.textContent = 'Start Live Speech';
      recognition = null;
    };

    recognition.onend = () => {
      if (!isRecording) {
        recordButton.textContent = 'Start Live Speech';
        if (!liveTranscriptBuffer) {
          showStatus('Listening stopped. You can start again anytime.', 'info');
        }
        recognition = null;
        return;
      }

      recognitionRestartTimer = setTimeout(() => {
        recognitionRestartTimer = null;
        if (isRecording) {
          recognition = new SpeechRecognitionCtor();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = navigator.language || 'en-US';
          recognition.maxAlternatives = 1;
          recognition.onstart = () => {
            recordButton.textContent = 'Stop Listening';
            showStatus('Listening... Speak now and your text will appear here.');
          };
          recognition.onresult = (event) => {
            let interimText = '';
            let finalText = '';

            for (let index = event.resultIndex; index < event.results.length; index += 1) {
              const result = event.results[index];
              const transcript = result[0].transcript.trim();
              if (result.isFinal) {
                finalText += `${transcript} `;
              } else {
                interimText += `${transcript} `;
              }
            }

            if (finalText) {
              liveTranscriptBuffer = `${liveTranscriptBuffer} ${finalText}`.trim();
              output.value = liveTranscriptBuffer;
              showStatus('Live transcription updated.', 'success');
            }

            if (interimText) {
              showStatus(`Listening... ${interimText.trim()}`);
            }
          };
          recognition.onerror = (event) => {
            const errorMessage = event.error || 'unknown';
            showStatus(`Speech recognition error: ${errorMessage}`, 'error');
            isRecording = false;
            recordButton.textContent = 'Start Live Speech';
            recognition = null;
          };
          recognition.start();
        }
      }, 400);
    };

    try {
      recognition.start();
    } catch (error) {
      showStatus('The browser speech service could not start. Please refresh and try again.', 'error');
      isRecording = false;
      recordButton.textContent = 'Start Live Speech';
      recognition = null;
    }
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    activeStream = stream;
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        recordedChunks.push(event.data);
      }
    };

    recorder.onstop = () => {
      const audioBlob = new Blob(recordedChunks, { type: 'audio/webm' });
      const recordingFile = new File([audioBlob], 'recording.webm', { type: 'audio/webm' });
      setSelectedFile(recordingFile, 'recording.webm');
      showStatus('Recording captured. You can transcribe it now.', 'success');
      recordedChunks = [];
      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop());
        activeStream = null;
      }
      isRecording = false;
      recordButton.textContent = 'Start Live Speech';
    };

    recorder.start();
    isRecording = true;
    recordButton.textContent = 'Stop Recording';
    showStatus('Recording in progress... Speak clearly into your microphone.');
  } catch (error) {
    showStatus('Microphone access was denied or is unavailable. Please allow permission and try again.', 'error');
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (!pendingFile && (!fileInput.files || fileInput.files.length === 0)) {
    showStatus('Please upload an audio file or record your voice before transcribing.', 'error');
    return;
  }

  const selectedAudio = pendingFile || fileInput.files[0];
  const formData = new FormData();
  formData.append('audio', selectedAudio, selectedAudio.name || 'audio.wav');

  setProcessing(true);
  showStatus('Processing your audio. This may take a few seconds...');

  try {
    const response = await fetch('/transcribe', {
      method: 'POST',
      body: formData,
    });

    const data = await response.json();
    if (data.success) {
      output.value = data.transcript;
      showStatus('Transcription completed successfully.', 'success');
    } else {
      output.value = '';
      showStatus(data.message || 'The transcription could not be completed.', 'error');
    }
  } catch (error) {
    showStatus('A network error occurred. Please try again.', 'error');
  } finally {
    setProcessing(false);
  }
});

copyButton.addEventListener('click', async () => {
  if (!output.value.trim()) {
    showStatus('There is no transcription to copy yet.', 'error');
    return;
  }

  try {
    await navigator.clipboard.writeText(output.value);
    showStatus('Transcription copied to clipboard.', 'success');
  } catch (error) {
    showStatus('Copying failed. Please select the text manually.', 'error');
  }
});

downloadButton.addEventListener('click', () => {
  if (!output.value.trim()) {
    showStatus('There is no transcription to download yet.', 'error');
    return;
  }

  const blob = new Blob([output.value], { type: 'text/plain;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'transcription.txt';
  link.click();
  URL.revokeObjectURL(link.href);
  showStatus('Transcription downloaded as a text file.', 'success');
});

resetButton.addEventListener('click', resetState);
