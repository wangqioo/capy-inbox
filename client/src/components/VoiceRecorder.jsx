import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';

export default function VoiceRecorder({ onRecorded }) {
  const [state, setState] = useState('idle'); // idle | recording | processing
  const [seconds, setSeconds] = useState(0);
  const mediaRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const recognitionRef = useRef(null);
  const transcriptRef = useRef('');

  useEffect(() => () => {
    clearInterval(timerRef.current);
    recognitionRef.current?.stop();
  }, []);

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      transcriptRef.current = '';

      // MediaRecorder for audio file
      const mr = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      mediaRef.current = mr;
      mr.ondataavailable = e => e.data.size && chunksRef.current.push(e.data);
      mr.start(100);

      // SpeechRecognition for real-time transcript
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) {
        const rec = new SR();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'zh-CN';
        rec.onresult = e => {
          let full = '';
          for (let i = 0; i < e.results.length; i++) {
            full += e.results[i][0].transcript;
          }
          transcriptRef.current = full;
        };
        rec.start();
        recognitionRef.current = rec;
      }

      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
      setState('recording');
    } catch (err) {
      console.error(err);
      alert('无法访问麦克风，请检查权限');
    }
  }

  function stopRecording() {
    clearInterval(timerRef.current);
    recognitionRef.current?.stop();
    setState('processing');

    const mr = mediaRef.current;
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
      const file = new File([blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
      onRecorded(file, transcriptRef.current);
      setState('idle');
    };
    mr.stop();
    mr.stream.getTracks().forEach(t => t.stop());
  }

  const fmt = s => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  if (state === 'recording') return (
    <button
      onClick={stopRecording}
      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 text-sm font-medium"
    >
      <span className="relative flex h-2 w-2">
        <span className="pulse-ring absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
      </span>
      {fmt(seconds)}
      <Square size={13} />
      停止
    </button>
  );

  if (state === 'processing') return (
    <span className="flex items-center gap-2 text-white/40 text-sm px-2">
      <Loader2 size={14} className="animate-spin" />
      处理中...
    </span>
  );

  return (
    <button
      onClick={startRecording}
      className="p-2 rounded-xl text-white/40 hover:text-white/70 hover:bg-surface-3 transition-colors"
      title="录制语音"
    >
      <Mic size={20} />
    </button>
  );
}
