import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getVoiceActionSignature,
  parseVoiceCommands,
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

const INTERIM_DEDUP_WINDOW_MS = 1600;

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
  const [lastTriggeredType, setLastTriggeredType] = useState<
    VoiceCommandAction['type'] | null
  >(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recentActionsRef = useRef<Map<string, number>>(new Map());
  const pulseTimerRef = useRef<number | null>(null);

  const onCommandRef = useRef(onCommand);
  onCommandRef.current = onCommand;

  const ttsEnabledRef = useRef(ttsEnabled);
  ttsEnabledRef.current = ttsEnabled;

  // Instant <5ms tactile Web Audio chime so voice response feels immediate
  const playAckTone = useCallback((isOff: boolean) => {
    if (!ttsEnabledRef.current || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(isOff ? 640 : 780, now);
      osc.frequency.exponentialRampToValueAtTime(
        isOff ? 440 : 1080,
        now + 0.065
      );

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    } catch {
      // Ignore AudioContext restrictions
    }
  }, []);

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
      utterance.rate = 1.18;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speechSynthesis errors
    }
  }, []);

  const triggerHighlight = useCallback((type: VoiceCommandAction['type']) => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    setLastTriggeredType(type);
    pulseTimerRef.current = window.setTimeout(() => {
      setLastTriggeredType(null);
      pulseTimerRef.current = null;
    }, 650);
  }, []);

  const dispatchActions = useCallback(
    (
      actions: VoiceCommandAction[],
      sourceTranscript: string,
      speakConfirmation: boolean
    ): boolean => {
      if (actions.length === 0) return false;

      const now = performance.now();
      const freshActions: VoiceCommandAction[] = [];

      for (const action of actions) {
        const sig = getVoiceActionSignature(action);
        const lastTime = recentActionsRef.current.get(sig) ?? 0;
        if (now - lastTime >= INTERIM_DEDUP_WINDOW_MS) {
          recentActionsRef.current.set(sig, now);
          freshActions.push(action);
        }
      }

      if (freshActions.length === 0) {
        return true; // Already executed via interim stream
      }

      // Prune old timestamps occasionally
      for (const [k, ts] of recentActionsRef.current.entries()) {
        if (now - ts > INTERIM_DEDUP_WINDOW_MS * 2) {
          recentActionsRef.current.delete(k);
        }
      }

      setErrorMessage(null);
      setLastTranscript(sourceTranscript);

      for (const action of freshActions) {
        onCommandRef.current(action);
      }

      const lastAction = freshActions[freshActions.length - 1];
      triggerHighlight(lastAction.type);

      const combinedFeedback = freshActions.map((a) => a.feedback).join(' · ');
      setFeedbackMessage(combinedFeedback);

      const isOffAction =
        'power' in lastAction && lastAction.power === 'OFF';
      playAckTone(isOffAction);

      if (speakConfirmation) {
        speakFeedback(combinedFeedback);
      }

      return true;
    },
    [playAckTone, speakFeedback, triggerHighlight]
  );

  const executeTranscript = useCallback(
    (transcript: string) => {
      const cleaned = transcript.trim();
      if (!cleaned) return;

      setLastTranscript(cleaned);
      const actions = parseVoiceCommands(cleaned, { allowGenericLamp: true });

      if (actions.length > 0) {
        dispatchActions(actions, cleaned, true);
      } else {
        setFeedbackMessage(
          `Perintah "${cleaned}" tidak dikenali. Coba: "Nyalakan komputer" atau "Nyalakan lampu belajar"`
        );
      }
    },
    [dispatchActions]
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
        'Browser ini belum mendukung Web Speech API. Gunakan Chrome/Edge atau ketik perintah di bawah.'
      );
      return;
    }

    setErrorMessage(null);
    setFeedbackMessage('Siap menerima perintah suara instan...');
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
        const text = (result[0]?.transcript ?? '').trim();
        if (!text) continue;

        if (result.isFinal) {
          setInterimTranscript('');
          const finalActions = parseVoiceCommands(text, {
            allowGenericLamp: true,
          });
          if (finalActions.length > 0) {
            dispatchActions(finalActions, text, true);
          } else {
            setLastTranscript(text);
            setFeedbackMessage(
              `Perintah "${text}" tidak dikenali. Coba: "Nyalakan komputer"`
            );
          }
        } else {
          interim += `${text} `;
        }
      }

      const cleanInterim = interim.trim();
      if (cleanInterim) {
        setInterimTranscript(cleanInterim);
        // Instant zero-wait execution on unambiguous interim commands
        const interimActions = parseVoiceCommands(cleanInterim, {
          allowGenericLamp: false,
        });
        if (interimActions.length > 0) {
          dispatchActions(interimActions, cleanInterim, false);
        }
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (
        event.error === 'not-allowed' ||
        event.error === 'service-not-allowed'
      ) {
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
      setErrorMessage(
        'Gagal memulai mikrofon. Coba klik tombol kontrol suara lagi.'
      );
    }
  }, [dispatchActions]);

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
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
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
    lastTriggeredType,
    toggleListening,
    stopListening,
    executeTranscript,
  };
}
