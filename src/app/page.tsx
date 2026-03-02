'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

export default function Home() {
  // สถานะหน้าจอ: 'locked', 'loading', 'active'
  const [appStatus, setAppStatus] = useState<'locked' | 'loading' | 'active'>('locked');

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [answer, setAnswer] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [recognition, setRecognition] = useState<any>(null);

  const answerBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (answerBoxRef.current) {
      answerBoxRef.current.scrollTop = answerBoxRef.current.scrollHeight;
    }
  }, [answer, items]);

  const speakText = useCallback((text: string, isWhisper: boolean = false) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel(); // ยกเลิกเสียงเก่าที่กำลังพูดอยู่

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'th-TH'; // ใช้ภาษาไทย

      // if (isWhisper) {
      //   // 🤫 โหมดกระซิบ (Stealth Mode)
      //   utterance.volume = 0.3; // ลดความดังลง (ค่าปกติ 1, ต่ำสุด 0)
      //   utterance.pitch = 0.4;  // กดเสียงให้ทุ้มต่ำ/แหบลง (ค่าปกติ 1, ต่ำสุด 0)
      //   utterance.rate = 0.85;  // พูดช้าลงนิดนึงให้ดูลึกลับ (ค่าปกติ 1)
      // } else {
      //   // 🔊 โหมดปกติ (Scuderia AI)
      //   utterance.volume = 1.0;
      //   utterance.pitch = 1.0;
      //   utterance.rate = 1.0;
      // }

      window.speechSynthesis.speak(utterance);
    }
  }, []);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      const recog = new SpeechRecognition();

      recog.lang = 'th-TH';
      recog.continuous = false;
      recog.interimResults = false;

      recog.onstart = () => setIsListening(true);

      recog.onresult = (event: any) => {
        const text = event.results[0][0].transcript.trim();
        setTranscript(text);
        setIsListening(false);
      };

      recog.onerror = (event: any) => {
        console.error("Speech Error:", event.error);
        setIsListening(false);
      };

      recog.onend = () => setIsListening(false);
      setRecognition(recog);
    } else {
      alert("⚠️ Browser ของคุณไม่รองรับการสั่งงานด้วยเสียง แนะนำให้ใช้ Chrome ครับ");
    }
  }, []);

  const startListening = (e?: any) => {
    if (e) e.preventDefault();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (recognition) {
      setTranscript("");
      try { recognition.start(); } catch (error) { console.log("Mic is already active"); }
    }
  };

  //  ควบคุมสถานะเครื่องยนต์ + ระบบเสียงท่อ 
  useEffect(() => {
    if (!transcript) return;
    const lowerText = transcript.toLowerCase();

    // ล็อคจอ -> สตาร์ทรถ
    if (appStatus === 'locked' && lowerText.includes('ระบบ') && lowerText.includes('สตาร์ท')) {
      setAppStatus('loading');
      setTranscript('');

      // เล่นเสียงสตาร์ทเครื่องยนต์
      const startAudio = new Audio('/enginerev.mp3');
      startAudio.volume = 1.0;
      startAudio.play().catch(e => console.log('Start Audio Error:', e));

      //  ดีเลย์ 1.5 วินาทีให้เสียงท่อคำรามก่อน แล้ว AI ค่อยพูดแทรก
      setTimeout(() => {
        speakText("Engine starting. Scuderia systems online.");
      }, 1500);

      //เพิ่มเวลาโหลดเป็น 5 วินาที
      setTimeout(() => {
        setAppStatus('active');
        setAnswer("ยินดีต้อนรับสู่โชว์รูมครับท่าน เครื่องยนต์พร้อมตอบสนองทุกคำสั่ง");
      }, 5000);
    }
    else if (appStatus === 'locked') {
      speakText("Access denied. รหัสกุญแจไม่ถูกต้อง");
      setTranscript('');
    }
    // ใช้งานอยู่ -> ดับรถ
    else if (appStatus === 'active' && lowerText.includes('ระบบ') && lowerText.includes('ดับ')) {

      // เล่นเสียงดับเครื่องยนต์
      const stopAudio = new Audio('/.mp3');
      stopAudio.volume = 1.0;
      stopAudio.play().catch(e => console.log('Stop Audio Error:', e));

      speakText("ระบบทั้งหมดกำลังปิดตัวลง... อาริเวเดร์ชี่");

      // ⏳ หน่วงเวลา 1.5 ให้เสียงเครื่องดับดังขึ้นก่อนที่หน้าจอจะตัดไปหน้าล็อค
      setTimeout(() => {
        setAppStatus('locked');
        setTranscript('');
        setAnswer('');
        setItems([]);
      }, 1500);
    }
    else if (appStatus === 'active') {
      handleVoiceSearch(transcript);
    }

  }, [transcript, appStatus, speakText]);

  const handleVoiceSearch = async (text: string) => {
    setAnswer("🏎️ กำลังดึงข้อมูล Telemetry...");
    setItems([]);

    try {
      const res = await fetch('/api/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: text }),
      });

      if (!res.ok) throw new Error(`Server Error: ${res.status}`);

      const data = await res.json();
      if (data.error) {
        setAnswer("Error: " + data.error);
      } else {
        setAnswer(data.answer);
        if (data.matches) setItems(data.matches);
        if (data.answer) speakText(data.answer);
      }
    } catch (err: any) {
      setAnswer("❌ ขัดข้อง: " + err.message);
    }
  };

  // ================== UI: 1. หน้า Locked  ==================
  if (appStatus === 'locked') {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center relative overflow-hidden transition-all duration-1000">

        {/* 1. Image Background (แทนที่ Video เดิม) */}
        <img
          src="/laferrari-dark-5120x2880-18929.jpg"
          alt="Ferrari background"
          className="fixed inset-0 w-full h-full object-cover -z-20 scale-110  transition-all duration-1000"
        />

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-600/20 rounded-full blur-[100px] pointer-events-none"></div>

        {/*  ส่วนของปุ่ม ENGINE START  */}
        <button
          onClick={startListening}
          disabled={isListening}
          className={`relative flex flex-col items-center justify-center 
  group transition-all duration-500 
  w-48 h-48 rounded-full 
  border-[19px] border-black
  shadow-[0_0_60px_rgba(0,0,0,0.6),inset_0_-12px_24px_rgba(0,0,0,0.8)] 
  ${isListening
              ? 'scale-90 shadow-[0_0_80px_rgba(250,204,21,0.7)]'
              : 'hover:scale-105 active:scale-95'
            } 
  bg-[#FFC700] overflow-hidden`}
        >

          <div className="relative z-10 text-black font-bold tracking-[0.2em] text-[10px] mb-1">
            ENGINE
          </div>

          <div className="relative z-10 text-black font-black tracking-tighter text-4xl mb-1 font-sans italic">
            START
          </div>

          <div className="relative z-10 text-black/70 font-bold tracking-[0.3em] text-[10px]">
            STOP
          </div>

          {/* เอฟเฟกต์  */}
          {isListening && (
            <div className="absolute inset-0 rounded-full border-4 border-yellow-400 animate-[pulse_0.8s_ease-in-out_infinite] opacity-60" />)}

          <div className="absolute -left-full top-0 h-full w-1/2 bg-white/20 blur-xl skew-x-[-20deg] animate-[shine_3s_linear_infinite]" />

          <div className="absolute bottom-0 w-full h-1/2 bg-gradient-to-t from-red-600/40 to-transparent blur-xl rounded-full"
          />
          {isListening && (
            <div className="absolute inset-0 rounded-full border-4 border-yellow-400 animate-[pulse_0.8s_ease-in-out_infinite] opacity-60"
            />
          )}

        </button>

        {/* Status Text */}
        <div className="relative z-10 mt-16 flex flex-col items-center">
          <p className="text-zinc-500 text-[10px] tracking-[0.8em] font-sans font-light uppercase mb-6 opacity-60">
            Scuderia System Offline
          </p>

          <div className="bg-black/40 backdrop-blur-md px-6 py-3 border border-zinc-800/50 rounded-full shadow-2xl transition-all duration-500">
            {isListening ? (
              <div className="flex items-center gap-3">
                <span className="w-2 h-2 bg-[#ED1C24] rounded-full animate-pulse shadow-[0_0_8px_#ED1C24]"></span>
                <span className="text-[#ED1C24] text-xs font-bold tracking-widest uppercase animate-pulse">
                  Listening to pilot...
                </span>
              </div>
            ) : (
              <span className="text-zinc-300 text-xs font-light tracking-widest uppercase">
                กดปุ่ม แล้วพูด <strong className="text-[#ED1C24] font-black ml-1">"ระบบ สตาร์ท"</strong>
              </span>
            )}
          </div>
        </div>

        {/* CSS Animation  */}
        <style jsx>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      </div>
    );
  }

  // ================== UI: 2. หน้า Loading ) ==================
  if (appStatus === 'loading') {
    return (
      // คอนเทนเนอร์หลัก: เปลี่ยนเป็น bg-black 
      <div className="h-screen w-full bg-[#000000] flex flex-col items-center justify-center overflow-hidden relative font-mono">

        {/* Telemetry */}
        <div className="absolute top-12 left-12 text-zinc-900 text-[9px] space-y-2 hidden md:block tracking-widest uppercase">
          <p className="flex items-center gap-2"><span className="w-1 h-1 bg-red-950 rounded-full animate-pulse"></span> Core_System: Active</p>
          <p className="flex items-center gap-2"><span className="w-1 h-1 bg-red-950 rounded-full"></span> V12_Ignition: Ready</p>
          <p className="flex items-center gap-2"><span className="w-1 h-1 bg-red-950 rounded-full"></span> Aero_Active: True</p>
        </div>

        <div className="relative z-10 w-full max-w-md text-center">
          {/* Header*/}
          <h2 className="text-[#9e1015] text-[10px] font-black animate-pulse tracking-[1.2em] uppercase mb-16 drop-shadow-[0_0_25px_rgba(158,16,21,0.4)]">
            V12 Ignition Sequence
          </h2>

          {/* บล็อกไฟ*/}
          <div className="flex justify-between gap-2 w-full mb-10 px-4">
            {[...Array(15)].map((_, i) => (
              <div
                key={i}
                // บล็อกที่ยังไม่ติด 
                className="h-12 w-full rounded-sm bg-zinc-900/30 border border-white/[0.03] animate-[led-ignite_4.5s_ease-in-out_both]"
                style={{ animationDelay: `${i * (4500 / 15)}ms` }}
              ></div>
            ))}
          </div>

          {/* Status & Progress */}
          <div className="flex justify-between items-end px-4 border-t border-white/[0.05] pt-8">
            <div className="text-left">
              <p className="text-zinc-800 text-[8px] uppercase tracking-[0.4em] mb-1">System_Output</p>
              <div className="text-zinc-600 text-[11px] font-light h-5 overflow-hidden font-mono">
                <span className="animate-pulse">{"$ >>> SYSTEMS CHECK: OK..."}</span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-5xl font-black text-white italic tracking-tighter drop-shadow-[0_0_20px_rgba(255,255,255,0.15)]">
                4.5<span className="text-xs text-[#9e1015] ml-1 not-italic font-bold">S</span>
              </span>
            </div>
          </div>
        </div>

        {/* Scanlines: ปรับให้บางลงมากที่สุดเพื่อไม่ให้รบกวนความดำล้วน */}
        <div className="fixed inset-0 pointer-events-none bg-[linear-gradient(rgba(0,0,0,0)_50%,rgba(255,255,255,0.02)_50%)] bg-[length:100%_4px] opacity-10"></div>

        <style jsx global>{`
        @keyframes led-ignite {
          0% { background-color: #09090b; box-shadow: none; transform: scaleY(1); }
          /* จังหวะที่ไฟติดจะสว่างวาบ (Red-600) แล้วค่อยดรอปลงเป็นแดงเข้ม */
          15% { background-color: #ED1C24; box-shadow: 0 0 30px #ED1C24; transform: scaleY(1.2); }
          100% { background-color: #9e1015; box-shadow: 0 0 15px rgba(158,16,21,0.5); transform: scaleY(1); }
        }
      `}</style>
      </div>
    );
  }


  // ================== UI: 3. หน้า Active ) ==================
  return (
    <div className="relative min-h-screen text-zinc-200 flex flex-col items-center p-6 sm:p-10 font-sans overflow-y-auto transition-all duration-1000">

      {/*  Video Background (ตั้งค่าเป็น fixed เพื่อให้อยู่กับที่เวลาเลื่อนหน้าจอ) */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="fixed inset-0 w-full h-full object-cover -z-20"
      >
        <source src="/Ferrari Daytona SP3.mp4" type="video/mp4" />
      </video>

      {/* แผ่นฟิลเตอร์กรองแสงวิดีโอ */}
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[3px] -z-10"></div>

      {/* ส่วนหัว SCUDERIA ONBOARD */}
      <h1 className="relative z-10 text-3xl sm:text-4xl font-black mb-8 text-white drop-shadow-[0_2px_10px_rgba(0,0,0,1)] text-center animate-fade-in-down uppercase tracking-widest flex items-center gap-4">
        <span className="w-12 h-[2px] bg-[#ED1C24]"></span>
        SCUDERIA ONBOARD
        <span className="w-12 h-[2px] bg-[#ED1C24]"></span>
      </h1>

      {/*  กล่อง UI หลัก  */}
      <div className="bg-[#050505]/80 backdrop-blur-2xl p-6 sm:p-10 shadow-[0_25px_80px_rgba(0,0,0,0.9)] w-full max-w-2xl border border-white/5 animate-fade-in-up relative rounded-xl z-10">

        {/* แถบสีธงชาติอิตาลี  */}
        <div className="absolute top-0 left-0 w-full h-1.5 flex rounded-t-xl overflow-hidden">
          <div className="w-1/3 h-full bg-[#009246]"></div>
          <div className="w-1/3 h-full bg-white"></div>
          <div className="w-1/3 h-full bg-[#CE2B37]"></div>
        </div>

       
        {/* ========================================================== */}
        <div className="flex justify-center gap-6 mb-12 mt-4">
          {/* ปุ่มสีเหลือง - SYSTEM CHECK */}
          <div className="flex flex-col items-center gap-2">
            <button type="button" className="w-12 h-12 rounded-full bg-[#FFEB00] shadow-[0_0_20px_rgba(255,235,0,0.3)] border-4 border-black active:scale-90 transition-transform flex items-center justify-center">
              <span className="text-black font-black text-[10px]">CHK</span>
            </button>
            <span className="text-[8px] text-zinc-500 tracking-tighter uppercase">Status</span>
          </div>

          {/* ปุ่มสีน้ำเงิน - TELEMETRY */}
          <div className="flex flex-col items-center gap-2">
            <button type="button" className="w-12 h-12 rounded-full bg-[#00529B] shadow-[0_0_20px_rgba(0,82,155,0.3)] border-4 border-black active:scale-90 transition-transform flex items-center justify-center">
              <span className="text-white font-black text-[10px]">TEL</span>
            </button>
            <span className="text-[8px] text-zinc-500 tracking-tighter uppercase">Data</span>
          </div>

          {/* ปุ่มสีเขียว - BOOST / EXECUTE */}
          <div className="flex flex-col items-center gap-2">
            <button type="button" className="w-12 h-12 rounded-full bg-[#009246] shadow-[0_0_20px_rgba(0,146,70,0.3)] border-4 border-black active:scale-90 transition-transform flex items-center justify-center">
              <span className="text-white font-black text-[10px]">GO</span>
            </button>
            <span className="text-[8px] text-zinc-500 tracking-tighter uppercase">Boost</span>
          </div>
        </div>

      
        {/* ปุ่มหลัก: PUSH TO COMMAND (ทรงกลมแบบปุ่มวิทยุ F1) */}
        
        <div className="flex flex-col items-center mb-10">
          <button
            type="button"
            onClick={startListening}
            disabled={isListening}
            // ดีไซน์
            className={`relative w-40 h-40 rounded-full flex items-center justify-center transition-all duration-500 border-[10px] border-zinc-900 shadow-[0_0_50px_rgba(0,0,0,0.8),inset_0_2px_10px_rgba(255,255,255,0.1)] 
        ${isListening
                ? 'bg-zinc-900 ring-4 ring-[#ED1C24] ring-opacity-50 animate-pulse'
                : 'bg-[#ED1C24] hover:scale-105 active:scale-95 hover:shadow-[0_0_40px_rgba(237,28,36,0.4)]'
              }`}
          >
            {/* เอฟเฟกต์ */}
            <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-black/40 via-transparent to-white/10 pointer-events-none"></div>

            <div className="relative z-10 flex flex-col items-center text-center">
              {isListening ? (
                <>
                  <div className="w-8 h-8 border-4 border-[#ED1C24] border-t-transparent rounded-full animate-spin mb-2"></div>
                  <span className="text-[10px] font-black text-[#ED1C24] tracking-tighter">LISTENING</span>
                </>
              ) : (
                <>
                  <span className="text-white font-black text-xs tracking-[0.2em] mb-1 drop-shadow-lg">PUSH TO</span>
                  <span className="text-white font-black text-2xl italic tracking-tighter drop-shadow-lg">TALK</span>
                </>
              )}
            </div>

            <div className="absolute inset-0 border border-white/5 rounded-full m-2"></div>
          </button>

          <div className="mt-6 text-center text-[9px] text-zinc-500 uppercase tracking-[0.5em] font-bold">
            System Standby // Unit 01
          </div>
        </div>

        <div className="text-center text-[10px] text-zinc-400 mb-8 uppercase tracking-widest">
          Say <strong className="text-[#ED1C24]">"ระบบ ดับ"</strong> to shut down engine
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-zinc-400 text-[10px] font-bold ml-1 flex items-center gap-2 uppercase tracking-[0.2em] drop-shadow-md">
              Pilot Input
            </label>
            {/* กล่อง Input  */}
            <div className="w-full p-4 bg-black/40 backdrop-blur-sm min-h-[60px] border-l-4 border-[#ED1C24] border-y border-r border-zinc-700/50 text-lg text-white font-light shadow-inner">
              {transcript || <span className="text-zinc-500 italic text-sm">Awaiting pilot command...</span>}
            </div>
          </div>

          <div className="space-y-2" ref={answerBoxRef}>
            <label className="text-zinc-400 text-[10px] font-bold ml-1 flex items-center gap-2 uppercase tracking-[0.2em] drop-shadow-md">
              System Output
            </label>
            {/* กล่อง Output */}
            <div className={`w-full p-4 min-h-[100px] border-l-4 border-zinc-400 border-y border-r border-zinc-700/50 backdrop-blur-sm whitespace-pre-line leading-relaxed shadow-inner transition-all duration-300 ${answer
              ? 'bg-zinc-900/50 text-zinc-100 font-light'
              : 'bg-black/40 text-zinc-500 italic flex items-center justify-center text-sm'
              }`}>
              {answer || "SYSTEM STANDBY."}
            </div>
          </div>
        </div>

        {/* ================== ส่วนแสดงข้อมูลรถ ================== */}
        {items.length > 0 && (
          <div className="mt-10 border-t border-zinc-700/60 pt-8 animate-fade-in">
            <h3 className="font-bold text-white mb-4 flex items-center gap-3 uppercase tracking-widest text-xs drop-shadow-md">
              <span className="w-1 h-4 bg-[#ED1C24]"></span>
              Telemetry Records
              <span className="text-[10px] bg-zinc-800/80 text-zinc-300 px-2 py-0.5 rounded-sm ml-auto backdrop-blur-sm">{items.length} FOUND</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
              {items.map((item, index) => (
                <div
                  key={index}
                  // การ์ดรถ
                  className="bg-[#0a0a0a]/60 backdrop-blur-lg border border-zinc-700/50 hover:border-[#ED1C24] transition-all duration-500 rounded-sm relative group overflow-hidden shadow-[0_5px_15px_rgba(0,0,0,0.5)] flex flex-col"
                >
                  {/* แถบสีแดงด้านซ้าย สว่างตอน Hover */}
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-zinc-700/50 group-hover:bg-[#ED1C24] transition-colors duration-500 shadow-[0_0_10px_#ED1C24] opacity-0 group-hover:opacity-100 z-20"></div>

                  {/* ส่วนแสดงรูปภาพ */}
                  {item.image && (
                    <div className="relative w-full h-48 overflow-hidden bg-black/40 border-b border-zinc-700/50 group-hover:border-[#ED1C24]/50 transition-colors duration-500">
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a]/80 via-transparent to-transparent z-10 pointer-events-none"></div>

                      <img
                        src={item.image}
                        alt={item.name || "Telemetry Image"}
                        className="w-full h-full object-cover grayscale-[40%] group-hover:grayscale-0 group-hover:scale-110 transition-all duration-700 ease-out"
                        onError={(e) => {
                          e.currentTarget.src = "FreeVector-Ferrari-Logo.jpg";
                        }}
                      />

                      {item.type && (
                        <div className="absolute top-3 right-3 z-10 bg-[#ED1C24] text-white text-[9px] font-bold px-2 py-1 uppercase tracking-widest shadow-lg">
                          {item.type}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="relative z-10 p-5 flex-grow flex flex-col">
                    <h4 className="text-white font-black text-xl mb-2 group-hover:text-[#ED1C24] transition-colors duration-300 tracking-wide uppercase drop-shadow-md">
                      {item.name || item.title || `Record #${index + 1}`}
                    </h4>

                    <p className="text-zinc-300 text-sm line-clamp-3 font-light leading-relaxed mb-4 flex-grow drop-shadow-sm">
                      {item.description || item.content || "No additional telemetry data available."}
                    </p>

                    {item.tags && item.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        {item.tags.slice(0, 3).map((tag: string, i: number) => (
                          <span key={i} className="text-[9px] text-zinc-200 border border-zinc-600 px-1.5 py-0.5 uppercase tracking-wider bg-black/40 group-hover:border-[#ED1C24]/50 transition-colors backdrop-blur-sm">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="pt-3 border-t border-zinc-700/50 flex justify-between items-center text-[10px] text-zinc-400 uppercase tracking-[0.1em] mt-auto">
                      <span className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 group-hover:animate-pulse shadow-[0_0_5px_#22c55e]"></span>
                        SYSTEM: OPTIMAL
                      </span>
                      <span>SEC: {String(index + 1).padStart(2, '0')}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <style jsx global>{`
        @keyframes fade-in-down {
          0% { opacity: 0; transform: translateY(-20px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes fade-in-up {
          0% { opacity: 0; transform: translateY(20px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in-down { animation: fade-in-down 0.8s ease-out; }
        .animate-fade-in-up { animation: fade-in-up 0.8s ease-out 0.2s both; }
        .animate-fade-in { animation: fade-in-up 0.6s ease-out both; }
      `}</style>
    </div>
  );
}