
const NOTE_STRINGS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];


const MIN_RMS = 0.015;       
const MIN_FREQ = 65;          
const MAX_FREQ = 1200;        
const SMOOTHING_ALPHA = 0.25; 

export class TunerEngine {

  constructor(onPitchCallback) {
    this.onPitchCallback = onPitchCallback;

    this.audioContext = null;
    this.analyser = null;
    this.mediaStream = null;
    this.buffer = null;

    this.isRunning = false;
    this.rafId = null;


    this.smoothedFreq = null;
  }

  async start() {
    if (this.isRunning) return;


    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false, 
        autoGainControl: false
      }
    });

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.audioContext = new AudioContextClass();

  
    const source = this.audioContext.createMediaStreamSource(this.mediaStream);
    this.analyser = this.audioContext.createAnalyser();

    this.analyser.fftSize = 2048;
    this.buffer = new Float32Array(this.analyser.fftSize);

    source.connect(this.analyser);

    this.isRunning = true;
    this.smoothedFreq = null;
    this.updateLoop();
  }

  stop() {
    this.isRunning = false;

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }


    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    this.smoothedFreq = null;
  }


  updateLoop() {
    if (!this.isRunning) return;


    this.analyser.getFloatTimeDomainData(this.buffer);


    const rawFreq = this.autoCorrelate(this.buffer, this.audioContext.sampleRate);

    if (rawFreq === -1 || rawFreq < MIN_FREQ || rawFreq > MAX_FREQ) {

      this.onPitchCallback(null);
    } else {
    
      if (this.smoothedFreq === null || Math.abs(rawFreq - this.smoothedFreq) / this.smoothedFreq > 0.08) {
        this.smoothedFreq = rawFreq;
      } else {
        this.smoothedFreq = this.smoothedFreq * (1 - SMOOTHING_ALPHA) + rawFreq * SMOOTHING_ALPHA;
      }


      const noteData = this.frequencyToNote(this.smoothedFreq);
      this.onPitchCallback(noteData);
    }


    this.rafId = requestAnimationFrame(() => this.updateLoop());
  }


  autoCorrelate(buf, sampleRate) {
    const size = buf.length;


    let rms = 0;
    for (let i = 0; i < size; i++) {
      rms += buf[i] * buf[i];
    }
    rms = Math.sqrt(rms / size);
    if (rms < MIN_RMS) return -1; 


    let r1 = 0;
    let r2 = size - 1;
    const threshold = 0.2;
    for (let i = 0; i < size / 2; i++) {
      if (Math.abs(buf[i]) < threshold) { r1 = i; break; }
    }
    for (let i = 1; i < size / 2; i++) {
      if (Math.abs(buf[size - i]) < threshold) { r2 = size - i; break; }
    }
    const trimmedBuf = buf.slice(r1, r2);
    const trimmedSize = trimmedBuf.length;
    if (trimmedSize < 2) return -1;


    const c = new Float32Array(trimmedSize);
    for (let lag = 0; lag < trimmedSize; lag++) {
      let sum = 0;
      for (let i = 0; i < trimmedSize - lag; i++) {
        sum += trimmedBuf[i] * trimmedBuf[i + lag];
      }
      c[lag] = sum;
    }


    let d = 0;
    while (d < trimmedSize - 1 && c[d] > c[d + 1]) {
      d++;
    }

 
    let maxVal = -1;
    let maxPos = -1;
    for (let i = d; i < trimmedSize; i++) {
      if (c[i] > maxVal) {
        maxVal = c[i];
        maxPos = i;
      }
    }

    if (maxPos <= 0) return -1;


    let T0 = maxPos;
    if (maxPos > 0 && maxPos < trimmedSize - 1) {
      const x1 = c[maxPos - 1];
      const x2 = c[maxPos];
      const x3 = c[maxPos + 1];
      const a = (x1 + x3 - 2 * x2) / 2;
      const b = (x3 - x1) / 2;
      if (a) T0 = maxPos - b / (2 * a);
    }

    return sampleRate / T0;
  }


  frequencyToNote(frequency) {

    const exactNoteNum = 12 * Math.log2(frequency / 440) + 69;
    const midi = Math.round(exactNoteNum);


    const cents = Math.round((exactNoteNum - midi) * 100);

    const note = NOTE_STRINGS[((midi % 12) + 12) % 12];
    const octave = Math.floor(midi / 12) - 1;

    return {
      note,       
      octave,     
      frequency,  
      cents       
    };
  }
}