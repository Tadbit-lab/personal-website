import { useState, useRef } from 'react';
import { adminRequest } from './adminApi';

export default function AdminVoiceRecorder() {
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [working, setWorking] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const startRecording = async () => {
    try {
      setStatusMsg('');
      audioChunksRef.current = [];
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        stream.getTracks().forEach(t => t.stop());
      };

      mediaRecorder.start(100);
      setRecording(true);
      setDuration(0);

      timerRef.current = window.setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
    } catch {
      setStatusMsg('Microphone permission required for voice broadcast.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const discardDraft = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioBlob(null);
    setAudioUrl(null);
    setDuration(0);
    setStatusMsg('Audio draft discarded.');
  };

  const handleBroadcast = async () => {
    if (!audioBlob) return;
    setWorking(true);
    setStatusMsg('');

    try {
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      reader.onloadend = async () => {
        const base64Audio = reader.result as string;
        await adminRequest('/api/admin/broadcast-voice', {
          method: 'POST',
          body: JSON.stringify({
            audioData: base64Audio,
            durationSec: duration,
            priority: 'urgent'
          })
        });
        setStatusMsg('Real voice broadcast sent to all connected players!');
        setAudioBlob(null);
        setAudioUrl(null);
        setDuration(0);
        setWorking(false);
      };
    } catch {
      setStatusMsg('Failed to dispatch voice broadcast.');
      setWorking(false);
    }
  };

  return (
    <div style={{ marginTop: '1rem', padding: '1rem', background: 'rgba(15, 23, 42, 0.6)', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.12)' }}>
      <div style={{ fontSize: '11px', fontFamily: '"DM Mono", monospace', fontWeight: 700, color: '#fbbf24', textTransform: 'uppercase', marginBottom: '8px' }}>
        Real Voice Broadcast (Recorded Audio)
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        {!recording ? (
          <button 
            type="button" 
            onClick={startRecording}
            disabled={working}
            style={{ background: 'rgba(239, 68, 68, 0.2)', border: '1px solid #ef4444', color: '#f87171', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}
          >
            Record Voice
          </button>
        ) : (
          <button 
            type="button" 
            onClick={stopRecording}
            style={{ background: '#ef4444', border: 'none', color: '#fff', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}
          >
            Stop ({duration}s)
          </button>
        )}

        {audioUrl && !recording && (
          <>
            <audio src={audioUrl} controls style={{ height: '32px', maxWidth: '200px' }} />
            <button 
              type="button" 
              onClick={handleBroadcast}
              disabled={working}
              style={{ background: '#38bdf8', border: 'none', color: '#0f172a', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}
            >
              {working ? 'Sending...' : 'Broadcast Voice'}
            </button>
            <button 
              type="button" 
              onClick={discardDraft}
              disabled={working}
              style={{ background: 'rgba(244, 63, 94, 0.15)', border: '1px solid rgba(244, 63, 94, 0.4)', color: '#f87171', padding: '8px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}
            >
              Discard Draft
            </button>
          </>
        )}
      </div>

      {statusMsg && <div style={{ fontSize: '11px', color: '#38bdf8', marginTop: '8px', fontFamily: '"DM Mono", monospace' }}>{statusMsg}</div>}
    </div>
  );
}
