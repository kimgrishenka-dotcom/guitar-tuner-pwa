


import { TunerEngine } from './audio.js';



const appContainer = document.querySelector('.app-container');
const noteNameEl = document.getElementById('note-name');
const noteOctaveEl = document.getElementById('note-octave');
const freqDisplayEl = document.getElementById('freq-display');
const centsDisplayEl = document.getElementById('cents-display');
const meterNeedleEl = document.getElementById('meter-needle');
const statusTextEl = document.getElementById('status-text');
const toggleMicBtn = document.getElementById('toggle-mic-btn');
const toggleMicLabel = document.getElementById('toggle-mic-label');



const IN_TUNE_THRESHOLD = 5;  
const CLOSE_THRESHOLD = 15;  
const SILENCE_TIMEOUT_MS = 800;

let isListening = false;
let silenceTimer = null;

const tuner = new TunerEngine(handlePitchUpdate);


function handlePitchUpdate(data) {

  if (!data) {
    if (!silenceTimer) {
      silenceTimer = setTimeout(() => {
        resetDisplayToListening();
        silenceTimer = null;
      }, SILENCE_TIMEOUT_MS);
    }
    return;
  }

 
  if (silenceTimer) {
    clearTimeout(silenceTimer);
    silenceTimer = null;
  }

  const { note, octave, frequency, cents } = data;


  noteNameEl.textContent = note;
  noteOctaveEl.textContent = octave;
  freqDisplayEl.textContent = `${frequency.toFixed(1)} Гц`;
  centsDisplayEl.textContent = `${cents > 0 ? '+' : ''}${cents} центов`;

  const clampedCents = Math.max(-50, Math.min(50, cents));
  const needlePercent = 50 + clampedCents; 
  meterNeedleEl.style.left = `${needlePercent}%`;


  const absCents = Math.abs(cents);
  appContainer.classList.remove('state-in-tune', 'state-close', 'state-out');

  if (absCents <= IN_TUNE_THRESHOLD) {
    appContainer.classList.add('state-in-tune');
    statusTextEl.textContent = 'Отлично! Струна настроена';
  } else if (absCents <= CLOSE_THRESHOLD) {
    appContainer.classList.add('state-close');
    statusTextEl.textContent = cents < 0 ? 'Чуть ниже - подтяните колок' : 'Чуть выше - ослабьте колок';
  } else {
    appContainer.classList.add('state-out');
    statusTextEl.textContent = cents < 0 ? 'Слишком низко - тяните выше' : 'Слишком высоко - ослабляйте';
  }
}



function resetDisplayToListening() {
  appContainer.classList.remove('state-in-tune', 'state-close', 'state-out');
  noteNameEl.textContent = '--';
  noteOctaveEl.textContent = '';
  freqDisplayEl.textContent = '0.0 Гц';
  centsDisplayEl.textContent = '0 центов';
  meterNeedleEl.style.left = '50%';
  statusTextEl.textContent = 'Слушаю... Дерните любую струну';
}



toggleMicBtn.addEventListener('click', async () => {
  if (!isListening) {
    await startTuner();
  } else {
    stopTuner();
  }
});


function stopTuner() {
  tuner.stop();
  isListening = false;

  if (silenceTimer) {
    clearTimeout(silenceTimer);
    silenceTimer = null;
  }

  appContainer.classList.remove('state-in-tune', 'state-close', 'state-out');
  toggleMicBtn.classList.remove('is-active');
  toggleMicLabel.textContent = 'Включить тюнер';
  noteNameEl.textContent = '--';
  noteOctaveEl.textContent = '';
  freqDisplayEl.textContent = '0.0 Гц';
  centsDisplayEl.textContent = '0 центов';
  meterNeedleEl.style.left = '50%';
  statusTextEl.textContent = 'Нажмите кнопку ниже, чтобы включить микрофон';
}


document.addEventListener('visibilitychange', () => {
  if (document.hidden && isListening) {
    stopTuner();
  }
});



if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => console.log('PWA: Service Worker успешно зарегистрирован'))
      .catch(err => console.warn('PWA: Ошибка регистрации Service Worker:', err));
  });
}