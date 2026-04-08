import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import db from '../db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Initialize Gemini API
function getAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new Error("Gemini API gilti ornatilmag'an, .env faylin tekserin'");
  }
  return new GoogleGenerativeAI(apiKey);
}

// Converts local file to GenerativePart format expected by Gemini
function fileToGenerativePart(filePath, mimeType) {
  if (!fs.existsSync(filePath)) return null;
  return {
    inlineData: {
      data: Buffer.from(fs.readFileSync(filePath)).toString("base64"),
      mimeType
    },
  };
}

/**
 * Ana tahlil funksiyasi — sabaqni AI bilan baholash
 */
export async function analyzeLesson(lessonId) {
  try {
    console.log(`🤖 [AI] Sabaq ${lessonId} tahlili baslandı...`);
    const genAI = getAIClient();
    
    // Bepul model — Gemini 2.0 Flash
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.0-flash",
      generationConfig: { 
        responseMimeType: "application/json",
        temperature: 0.3 // Aniqroq natija uchun
      } 
    });

    // Sabaq ma'lumotlarini bazadan olish
    const lesson = db.prepare(`
      SELECT l.*, 
             t.full_name as teacher_name, t.subject as teacher_subject,
             t.qualification, t.experience_years,
             c.topic as planned_topic, c.learning_objectives, c.homework
      FROM lessons l
      LEFT JOIN teachers t ON l.teacher_id = t.id
      LEFT JOIN curriculum c ON l.curriculum_id = c.id
      WHERE l.id = ?
    `).get(lessonId);

    if (!lesson) throw new Error('Sabaq tabılmadı');

    // O'quvchilar ro'yxati
    const students = db.prepare('SELECT * FROM students WHERE class_name = ?').all(lesson.class_name);
    
    // O'qituvchining dars rejesi (teacher_plans dan)
    let teacherPlan = null;
    if (lesson.teacher_id) {
      teacherPlan = db.prepare(`
        SELECT * FROM teacher_plans 
        WHERE teacher_id = ? AND class_name = ? AND is_file = 0
        ORDER BY ABS(julianday(plan_date) - julianday(?)) ASC
        LIMIT 1
      `).get(lesson.teacher_id, lesson.class_name, lesson.lesson_date);
    }

    // Kamera kadrlarini yuklash
    const framesDir = path.join(__dirname, '..', '..', 'frames', lessonId.toString());
    const frameParts = [];
    if (fs.existsSync(framesDir)) {
      const files = fs.readdirSync(framesDir).filter(f => f.endsWith('.jpg') || f.endsWith('.png')).slice(0, 10);
      for (const file of files) {
        const part = fileToGenerativePart(path.join(framesDir, file), "image/jpeg");
        if (part) frameParts.push(part);
      }
    }

    console.log(`📸 [AI] Kadrlar soni: ${frameParts.length}`);

    const prompt = `
      Sen qatıy hám obyektiv bilim beriwdi bahalaw ekspertisin (mektep inspektori).
      Wazıpań: Tómendegi maǵlıwmatlardı hám (eger bar bolsa) kamera kadrların tahlil etip, oqıtıwshınıń sabaq ótiwín 100 ballıq sistema boyınsha bahalaw.
      BARLIQ matnler SOF QARAQALPAQ TILINDE jazıl bolsın!

      === SABAQ MAǴLIWMATları ===
      Oqıtıwshı: ${lesson.teacher_name || 'Belgisiz'}
      Páni: ${lesson.teacher_subject || ''}
      Malakası: ${lesson.qualification || 'Belgisiz'}
      Tajriyba: ${lesson.experience_years || 0} jıl
      Sinf: ${lesson.class_name}
      Sáne: ${lesson.lesson_date}
      Waqıt: ${lesson.start_time || ''} - ${lesson.end_time || ''}
      
      === REJADAGI MAVZU ===
      Tema: ${lesson.planned_topic || lesson.topic || 'Kiritilmegen'}
      Maqsatlar: ${lesson.learning_objectives || 'Kiritilmegen'}
      Úy wazıypası: ${lesson.homework || 'Kiritilmegen'}

      ${teacherPlan ? `
      === OQITIWSHI ÓZ DÁRS REJESI ===
      Reja teması: ${teacherPlan.topic}
      Kúnler: ${teacherPlan.days_of_week || ''}
      Waqıt: ${teacherPlan.start_time || ''} - ${teacherPlan.end_time || ''}
      Izoh: ${teacherPlan.notes || ''}
      ` : ''}

      === OQIWSHILAR (${students.length} adam) ===
      ${students.length > 0 ? students.map(s => `- ID:${s.id} ${s.full_name} (orin: ${s.seat_number || '?'})`).join('\n') : 'Oqıwshılar tizimi kiritilmegen'}

      === BAHALAW KRITERIYALARI (hár biri 0-100 ball) ===
      1. teacher_preparation_score — Dársge tayarlanǵanlıq (materiallar, rejeni biliwi)
      2. topic_coverage_score — Temanı qanshelik jaqsı túsindirip bergeni
      3. plan_adherence_score — Rejadaǵı temagha moslıǵı (eger reja bar bolsa)
      4. teaching_methodology_score — Oqıtıw usılı (pedagogika, metodika)
      5. student_engagement_score — Oqıwshılardı jalp qılıw (dıqqat, qızıǵıw)
      6. board_usage_score — Doskadan, proyektor yamasa ekrandan paydalanıw
      7. communication_score — Muloqat qábilet (til, intonatsiya, anıqlıq)
      8. time_management_score — Waqıttı durıs paylaw

      Qaytarıladıǵan JSON formati (BARLIQ MATNLER QARAQALPAQ TILINE):
      {
        "teacher_scores": {
          "teacher_preparation_score": (int 0-100),
          "topic_coverage_score": (int 0-100),
          "plan_adherence_score": (int 0-100),
          "teaching_methodology_score": (int 0-100),
          "student_engagement_score": (int 0-100),
          "board_usage_score": (int 0-100),
          "communication_score": (int 0-100),
          "time_management_score": (int 0-100),
          "overall_teacher_score": (int 0-100 — ortasha)
        },
        "class_stats": {
          "total_students": (int),
          "active_students": (int),
          "passive_students": (int),
          "avg_understanding_percent": (int 0-100)
        },
        "texts": {
          "teacher_analysis_text": "Oqıtıwshınıń sabaq ótiw sıpatı haqqında batafsil tahlil (300+ sóz).",
          "class_analysis_text": "Sinfdaǵı ulıwma jaǵday, tártip hám ózlestiw tahlili.",
          "recommendations": "Oqıtıwshıǵa sabaqtı jaqsılaw ushın anıq mashalar (5+ usınıs).",
          "board_content_summary": "Doskada yamasa ekranda namayısh etilgenler.",
          "plan_comparison_text": "Haqıyqıy ótilgen sabaqtıń rejedegi temagha moslıq tahlili.",
          "speech_analysis": "Oqıtıwshınıń sóylew stili, tıl bayanlıǵı, túsiniklilik."
        },
        "students_analysis": [
          {
            "student_id": (int),
            "attention_score": (int 0-100),
            "understanding_score": (int 0-100),
            "participation_score": (int 0-100),
            "monitor_activity_score": (int 0-100),
            "overall_score": (int 0-100),
            "behavior_notes": "Xulq haqqında izoh",
            "ai_comment": "Shaxsıy usınıs"
          }
        ]
      }

      ${frameParts.length === 0 ? 'DIQQAT: Kamera kadrlari joq — tek maǵlıwmatlar boyınsha bahalaw.' : 'Tómendegi kamera kadrlarin tahlil et hám bahalawǵa qos.'}
    `;

    // Gemini API ga so'rov
    console.log(`🚀 [AI] Gemini API ga so'rov jiberilyapti...`);
    const result = await model.generateContent([prompt, ...frameParts]);
    
    const responseText = result.response.text();
    let parsedData;
    
    try {
      parsedData = JSON.parse(responseText);
    } catch (parseErr) {
      // JSON dagi qo'shimcha matnlarni tozalash
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsedData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('AI javabi JSON formatında emes: ' + responseText.substring(0, 200));
      }
    }

    console.log(`✅ [AI] Tahlil jakunlandı! Overall score: ${parsedData.teacher_scores?.overall_teacher_score}`);

    // Bazaga saqlash (tranzaksiya)
    const saveAnalysis = db.transaction(() => {
      // 1. Asosiy tahlil
      db.prepare(`
        INSERT OR REPLACE INTO lesson_analysis (
          lesson_id, 
          teacher_preparation_score, topic_coverage_score, plan_adherence_score,
          teaching_methodology_score, student_engagement_score, board_usage_score,
          communication_score, time_management_score, overall_teacher_score,
          total_students, active_students, passive_students, avg_understanding_percent,
          teacher_analysis_text, class_analysis_text, recommendations, board_content_summary, 
          plan_comparison_text, speech_analysis
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        lessonId,
        parsedData.teacher_scores.teacher_preparation_score,
        parsedData.teacher_scores.topic_coverage_score,
        parsedData.teacher_scores.plan_adherence_score,
        parsedData.teacher_scores.teaching_methodology_score,
        parsedData.teacher_scores.student_engagement_score,
        parsedData.teacher_scores.board_usage_score,
        parsedData.teacher_scores.communication_score,
        parsedData.teacher_scores.time_management_score,
        parsedData.teacher_scores.overall_teacher_score,
        parsedData.class_stats?.total_students || 0,
        parsedData.class_stats?.active_students || 0,
        parsedData.class_stats?.passive_students || 0,
        parsedData.class_stats?.avg_understanding_percent || 0,
        parsedData.texts.teacher_analysis_text,
        parsedData.texts.class_analysis_text,
        parsedData.texts.recommendations,
        parsedData.texts.board_content_summary,
        parsedData.texts.plan_comparison_text,
        parsedData.texts.speech_analysis
      );

      // 2. Har bir o'quvchi tahlili 
      if (parsedData.students_analysis && parsedData.students_analysis.length > 0) {
        // Eski tahlillarni o'chirish
        db.prepare('DELETE FROM student_analysis WHERE lesson_id = ?').run(lessonId);
        
        const stmt = db.prepare(`
          INSERT INTO student_analysis (
            lesson_id, student_id, attention_score, understanding_score,
            participation_score, monitor_activity_score, overall_score,
            behavior_notes, ai_comment
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const sa of parsedData.students_analysis) {
          stmt.run(
            lessonId, sa.student_id, sa.attention_score, sa.understanding_score,
            sa.participation_score, sa.monitor_activity_score, sa.overall_score,
            sa.behavior_notes, sa.ai_comment
          );
        }
      }

      // Sabaq statusini yangilash
      db.prepare("UPDATE lessons SET status = 'analyzed' WHERE id = ?").run(lessonId);
    });

    saveAnalysis();
    console.log(`✅ [AI] Sabaq ${lessonId} bazaǵa saqlandi!`);
    
    return parsedData;
  } catch (error) {
    console.error(`❌ [AI] Tahlil qáteligi:`, error.message);
    db.prepare("UPDATE lessons SET status = 'error' WHERE id = ?").run(lessonId);
    throw error;
  }
}

/**
 * API kalitni tekshirish (ishlaydi yoki yo'q)
 */
export async function testAIConnection() {
  const models = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-2.0-flash-lite'];
  try {
    const genAI = getAIClient();
    for (const modelName of models) {
      try {
        console.log(`🔍 [AI] Testing model: ${modelName}...`);
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent("Sálem! Sen qaysi model ekenligiñdi ayt hám 'AI ishlaydi' dep jawap ber.");
        const text = result.response.text();
        return { success: true, model: modelName, response: text };
      } catch (e) {
        console.log(`⚠️ [AI] ${modelName} islemedi: ${e.message.substring(0, 100)}`);
        continue;
      }
    }
    return { success: false, error: 'Barlıq modellerdiń kvotası tugagan. Yañı API kalit yaratıń.' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
