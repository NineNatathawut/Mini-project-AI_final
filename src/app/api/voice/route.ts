import { NextResponse } from 'next/server';
import ferrariData from '@/data/solar_system.json';

export async function POST(req: Request) {
  try {
    const { transcript } = await req.json();

    if (!transcript) {
      return NextResponse.json({ error: 'No transcript' }, { status: 400 });
    }

    const query = transcript.toLowerCase().trim();

    let filteredMatches: any[] = [];
    let isShowAll = false; 
    
    // 🏎️ 1. ดักจับคำสั่งพิเศษ "แสดงรถทั้งหมด"
    
    if (query.includes("แสดงรถทั้งหมด") || query.includes("รถทั้งหมด")) {
      filteredMatches = ferrariData as any[]; 
      isShowAll = true;
    } else {
      // 2. ระบบค้นหา
      filteredMatches = (ferrariData as any[]).filter(item => {
        const name = item.name?.toLowerCase() || "";
        const desc = item.description?.toLowerCase() || "";
        const year = item.year?.toString() || "";
        const tags = item.tags || [];

        // เช็คแบบปกติ: คำพูดบอส ไปตรงกับชื่อ, ปี, หรือรายละเอียดไหม
        const basicMatch = name.includes(query) || year.includes(query) || desc.includes(query);

        // เช็คว่า "Tag ของรถคันนี้" ไปซ่อนอยู่ใน "คำพูดของบอส" ไหม?
        const tagsMatch = tags.some((tag: string) => {
          const tagLower = tag.toLowerCase();
          // ป้องกันไม่ให้เอา Tag สั้นๆ ไปจับมั่วๆ
          if (tagLower.length < 2) return false;

          return query.includes(tagLower) || tagLower.includes(query);
        });

        return basicMatch || tagsMatch;
      });
    }

    const n8nUrl = 'https://riffernine.app.n8n.cloud/webhook/it-shop-voice';

    // ส่งข้อมูลไปให้ n8n
    const response = await fetch(n8nUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: transcript,
        matches: filteredMatches,
        full_database_count: (ferrariData as any[]).length
      }),
    });

    if (!response.ok) {
      console.error('n8n failed:', response.status);
    }

    const data = await response.json().catch(() => ({ answer: "" }));

  
    // จูนคำตอบ AI (System Output)
   
    let finalAnswer = "";

    if (query.includes("แสดงรถทั้งหมด") || query.includes("รถทั้งหมด")) {
      filteredMatches = (ferrariData as any[]).filter(item => item.category === "Car");
      isShowAll = true;

    }
    else if (filteredMatches.length === 1) {
      const car = filteredMatches[0];
      finalAnswer = `${car.name || ''} ผลิตในปี ${car.year || 'ไม่ระบุปี'} ${car.description || ''}`.trim();
    }
    else if (filteredMatches.length > 1) {
      finalAnswer = `พบข้อมูล Telemetry สำหรับ "${transcript}" ทั้งหมด ${filteredMatches.length} รายการครับ`;
    }
    else {
      finalAnswer = data.answer || `ไม่พบข้อมูล Telemetry สำหรับ "${transcript}" ในระบบครับ`;
    }

    // ส่งกลับไปแสดงผลที่หน้าจอ
    return NextResponse.json({
      answer: finalAnswer,
      matches: filteredMatches
    });

  } catch (error) {
    console.error('Server Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}