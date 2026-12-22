import { matchWakeWord } from './rules';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export type VoiceStatus = 'unsupported' | 'idle' | 'listening' | 'denied';

export class WakeWordListener {
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;
  private wakeWord = 'awaken';
  private lastTriggerAt = 0;
  private onWakeWord: (word: string) => void;
  private onTranscript: (text: string) => void;
  private onStatus: (status: VoiceStatus) => void;

  constructor(callbacks: {
    onWakeWord: (word: string) => void;
    onTranscript: (text: string) => void;
    onStatus: (status: VoiceStatus) => void;
  }) {
    this.onWakeWord = callbacks.onWakeWord;
    this.onTranscript = callbacks.onTranscript;
    this.onStatus = callbacks.onStatus;
  }

  public isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }

  public setWakeWord(word: string): void {
    this.wakeWord = word.trim().toLowerCase() || 'awaken';
  }

  public start(): void {
    if (this.active) return;
    if (!this.isSupported()) {
      this.onStatus('unsupported');
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!RecCtor) {
      this.onStatus('unsupported');
      return;
    }

    const rec = new RecCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';

    rec.onresult = (event) => {
      let chunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res && res[0]) {
          chunk += ' ' + res[0].transcript;
        }
      }
      const trimmed = chunk.trim();
      if (!trimmed) return;
      this.onTranscript(trimmed);

      const matched = matchWakeWord(trimmed, this.wakeWord);
      const now = performance.now();
      if (matched && now - this.lastTriggerAt > 1200) {
        this.lastTriggerAt = now;
        this.onWakeWord(matched);
      }
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        this.active = false;
        this.onStatus('denied');
      }
    };

    rec.onend = () => {
      if (this.active) {
        try {
          rec.start();
        } catch {
          this.active = false;
          this.onStatus('idle');
        }
      }
    };

    try {
      rec.start();
      this.recognition = rec;
      this.active = true;
      this.onStatus('listening');
    } catch {
      this.active = false;
      this.onStatus('idle');
    }
  }

  public stop(): void {
    this.active = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore stop errors
      }
      this.recognition = null;
    }
    this.onStatus(this.isSupported() ? 'idle' : 'unsupported');
  }
}
