import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Mic, Square, Check, RefreshCw, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getSpeechLanguageCode } from '../../translations';

interface VoiceInputModalProps {
  isOpen: boolean;
  onClose: () => void;
  fieldName: string;
  onApplyText: (text: string) => void;
  initialText?: string;
}

const SAMPLE_SPEECH_TRANSCRIPTS: Record<string, Record<string, string>> = {
  'Product Name': {
    Kannada: 'ಚನ್ನಪಟ್ಟಣ ಮರದ ತೂಗು ಕುದುರೆ ಆಟಿಕೆ',
    Hindi: 'चन्नपटना हस्तनिर्मित लकड़ी का झूला घोड़ा',
    Malayalam: 'ചന്നപട്ടണം മരക്കുതിര കളിപ്പാട്ടം',
    English: 'Channapatna Handcrafted Natural Lacware Rocking Horse'
  },
  'Description': {
    Kannada: 'ಈ ಆಟಿಕೆಯನ್ನು ನೈಸರ್ಗಿಕ ಅಲೆ ಮರದಿಂದ ಮಾಡಲಾಗಿದೆ ಮತ್ತು ಸುರಕ್ಷಿತ ತರಕಾರಿ ಬಣ್ಣಗಳನ್ನು ಬಳಸಲಾಗಿದೆ.',
    Hindi: 'यह पारंपरिक खिलौना प्राकृतिक अले की लकड़ी से बना है और इस पर सुरक्षित प्राकृतिक रंगों की पॉलिश की गई है।',
    Malayalam: 'പ്രകൃതിദത്ത മരം കൊണ്ട് നിർമ്മിച്ച പാരമ്പര്യ കളിപ്പാട്ടം.',
    English: 'Handcrafted non-toxic lacquer finished wooden rocking horse made from Wrightia tinctoria (Aale mara) wood with natural vegetable dyes.'
  }
};

export const VoiceInputModal: React.FC<VoiceInputModalProps> = ({
  isOpen,
  onClose,
  fieldName,
  onApplyText,
  initialText = ''
}) => {
  const { selectedLanguage, t } = useAuth();
  const [recordingState, setRecordingState] = useState<'idle' | 'listening' | 'transcribing' | 'completed'>('idle');
  const [transcript, setTranscript] = useState(initialText);

  const speechLangCode = getSpeechLanguageCode(selectedLanguage);

  useEffect(() => {
    if (isOpen) {
      setRecordingState('idle');
      setTranscript(initialText);
    }
  }, [isOpen, initialText]);

  const startListening = () => {
    setRecordingState('listening');

    // Attempt browser Web Speech API Recognition if available
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = speechLangCode;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event: any) => {
          const text = event.results[0][0].transcript;
          setTranscript(text);
          setRecordingState('completed');
        };

        recognition.onerror = () => {
          // Fallback simulation
          fallbackSpeechSimulation();
        };

        recognition.start();
        return;
      } catch {
        // Fallback simulation
      }
    }

    fallbackSpeechSimulation();
  };

  const fallbackSpeechSimulation = () => {
    setTimeout(() => {
      setRecordingState('transcribing');
      setTimeout(() => {
        const samples = SAMPLE_SPEECH_TRANSCRIPTS[fieldName] || SAMPLE_SPEECH_TRANSCRIPTS['Product Name'];
        const text = samples[selectedLanguage] || samples['English'];
        setTranscript(text);
        setRecordingState('completed');
      }, 1000);
    }, 2500);
  };

  const stopListening = () => {
    if (recordingState === 'listening') {
      setRecordingState('transcribing');
    }
  };

  const handleApply = () => {
    onApplyText(transcript);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`${t('voice_modal_title')} (${selectedLanguage} - ${speechLangCode})`} maxWidth="md">
      <div className="space-y-6">
        <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <span>{t('voice_target_field')}: <strong className="text-slate-800">{fieldName}</strong></span>
          <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-medium font-mono">
            {speechLangCode}
          </span>
        </div>

        {/* Central Audio Recording Interface */}
        <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-gradient-to-b from-amber-50/50 to-white border border-amber-900/10">
          {recordingState === 'idle' && (
            <div className="text-center space-y-4">
              <button
                onClick={startListening}
                className="w-20 h-20 rounded-full bg-heritage-terracotta text-white flex items-center justify-center shadow-xl hover:scale-105 transition-transform group relative"
              >
                <Mic className="w-9 h-9" />
                <span className="absolute inset-0 rounded-full border-2 border-heritage-terracotta animate-ping opacity-30"></span>
              </button>
              <p className="text-sm font-semibold text-slate-800">{t('voice_tap_to_speak')}</p>
              <p className="text-xs text-slate-500">{t('voice_speak_prompt').replace('{lang}', `${selectedLanguage} (${speechLangCode})`)}</p>
            </div>
          )}

          {recordingState === 'listening' && (
            <div className="text-center space-y-4">
              <button
                onClick={stopListening}
                className="w-20 h-20 rounded-full bg-red-600 text-white flex items-center justify-center shadow-xl animate-pulse"
              >
                <Square className="w-8 h-8 fill-white" />
              </button>

              <div className="flex items-center gap-1.5 justify-center h-8 my-2">
                <div className="w-1.5 bg-red-500 rounded-full animate-wave-1"></div>
                <div className="w-1.5 bg-red-500 rounded-full animate-wave-2"></div>
                <div className="w-1.5 bg-red-500 rounded-full animate-wave-3"></div>
                <div className="w-1.5 bg-red-500 rounded-full animate-wave-4"></div>
              </div>

              <p className="text-sm font-bold text-red-600 animate-pulse">{t('voice_listening')}</p>
            </div>
          )}

          {recordingState === 'transcribing' && (
            <div className="text-center space-y-3 py-4">
              <RefreshCw className="w-10 h-10 text-heritage-terracotta animate-spin mx-auto" />
              <p className="text-sm font-semibold text-slate-800">{t('voice_processing')}</p>
            </div>
          )}

          {recordingState === 'completed' && (
            <div className="w-full space-y-3">
              <div className="flex items-center justify-between text-xs text-emerald-700 font-medium">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-4 h-4 text-emerald-600" /> {t('voice_recognized_title')} ({selectedLanguage})
                </span>
                <button onClick={startListening} className="text-heritage-terracotta hover:underline flex items-center gap-1">
                  <RefreshCw className="w-3 h-3" /> {t('voice_re_record')}
                </button>
              </div>

              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={3}
                className="w-full p-3 rounded-xl border border-amber-300 focus:ring-2 focus:ring-heritage-terracotta text-sm text-slate-800"
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>
            {t('btn_cancel')}
          </Button>
          <Button
            variant="primary"
            onClick={handleApply}
            disabled={!transcript || recordingState === 'listening'}
            icon={<Check className="w-4 h-4" />}
          >
            {t('voice_insert_btn')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
