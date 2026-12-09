import { useCallback, useEffect, useRef, useState } from 'react';
import {
  parseVoiceCommand,
  type VoiceCommandAction,
} from '../utils/voiceCommandParser';

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionResultItem;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function useVoiceControl(
  onCommand: (action: VoiceCommandAction) => void
) {
  const [isSupported] = useState<boolean>(
    () => getSpeechRecognitionConstructor() !== null
  );
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastTranscript, setLastTranscript] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(true);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const onCommandRef = useRef(onCommand);
  onCommandRef.current = onCommand;
  const ttsEnabledRef = useRef(ttsEnabled);
  ttsEnabledRef.current = ttsEnabled;

  const speakFeedback = useCallback((text: string) => {
    if (
      !ttsEnabledRef.current ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID';
      utterance.rate = 1.05;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore TTS failures
    }
  }, []);

  const executeTranscript = useCallback(
    (transcript: string) => {
      const cleaned = transcript.trim();
      if (!cleaned) return;

      setLastTranscript(cleaned);
      const parsed = parseVoiceCommand(cleaned);
      if (parsed) {
        setErrorMessage(null);
        setFeedbackMessage(parsed.feedback);
        onCommandRef.current(parsed);
        speakFeedback(parsed.feedback);
      } else {
        setFeedbackMessage(
          `Perintah "${cleaned}" tidak dikenali. Coba: "Nyalakan lampu belajar"`
        );
      }
    },
    [speakFeedback]
  );

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already stopped
      }
    }
  }, []);

  const startListening = useCallback(() => {
    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) {
      setErrorMessage(
        'Browser ini belum mendukung Web Speech API. Gunakan Chrome atau Edge, atau ketik perintah di bawah.'
      );
      return;
    }

    setErrorMessage(null);
    setFeedbackMessage('Mendengarkan perintah suara...');
    shouldKeepListeningRef.current = true;

    const recognition = new SpeechRec();
    recognition.lang = 'id-ID';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) {
          setInterimTranscript('');
          executeTranscript(text);
        } else {
          interim += text;
        }
      }
      if (interim) {
        setInterimTranscript(interim.trim());
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        shouldKeepListeningRef.current = false;
        setIsListening(false);
        setErrorMessage(
          'Izin mikrofon ditolak. Aktifkan akses mikrofon pada browser untuk menggunakan kontrol suara.'
        );
      } else if (event.error === 'audio-capture') {
        shouldKeepListeningRef.current = false;
        setIsListening(false);
        setErrorMessage('Mikrofon tidak ditemukan pada perangkat ini.');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setErrorMessage(`Gangguan pengenalan suara (${event.error}).`);
      }
    };

    recognition.onend = () => {
      if (shouldKeepListeningRef.current) {
        try {
          recognition.start();
        } catch {
          shouldKeepListeningRef.current = false;
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      shouldKeepListeningRef.current = false;
      setIsListening(false);
      setErrorMessage('Gagal memulai mikrofon. Coba klik tombol kontrol suara lagi.');
    }
  }, [executeTranscript]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    interimTranscript,
    lastTranscript,
    feedbackMessage,
    errorMessage,
    ttsEnabled,
    setTtsEnabled,
    toggleListening,
    stopListening,
    executeTranscript,
  };
}
