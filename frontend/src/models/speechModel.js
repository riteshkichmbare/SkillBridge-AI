// Speaking and listening, both built into the browser: free, and no key.
const Recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;

const MIC_ERRORS = {
  'not-allowed': 'The microphone is blocked. Allow it next to the address bar, or type your question.',
  'audio-capture': 'No microphone was found. Please type your question.',
  'no-speech': 'I did not hear anything. Press the mic and try again.',
};

export const speechModel = {
  canListen: () => Boolean(Recognition()),
  canSpeak: () => Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance),

  /**
   * Listens to one question. `onText` gets the words so far, `onError` a message to show, and `onEnd`
   * runs when listening stops for any reason. Returns a function that stops it.
   */
  listen({ onText, onError, onEnd }) {
    const mic = new (Recognition())();
    mic.lang = 'en-IN';
    mic.interimResults = true;
    mic.onresult = e => onText([...e.results].map(r => r[0].transcript).join(' ').replace(/\s+/g, ' ').trim());
    mic.onerror = ({ error }) => {
      if (error === 'aborted') return; // Stopped by us.
      onError(MIC_ERRORS[error === 'service-not-allowed' ? 'not-allowed' : error] || 'Speaking is not available right now. Please type your question.');
    };
    mic.onend = onEnd;
    mic.start();
    return () => mic.abort();
  },

  /** Reads a text aloud, instead of anything being read now. Returns a function that stops it. */
  speak(text, onEnd) {
    const synth = window.speechSynthesis;
    synth.cancel();
    const speech = new window.SpeechSynthesisUtterance(text);
    // A Hindi answer needs a Hindi voice.
    speech.lang = /[\u0900-\u097F]/.test(text) ? 'hi-IN' : 'en-IN';
    speech.onend = onEnd;
    speech.onerror = onEnd;
    synth.speak(speech);
    return () => { speech.onend = null; speech.onerror = null; synth.cancel(); };
  },
};
