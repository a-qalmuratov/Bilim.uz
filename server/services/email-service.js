import nodemailer from 'nodemailer';

// Gmail SMTP transporter
let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }
  return transporter;
}

/**
 * O'qituvchiga taklif xatini jo'natish
 */
export async function sendInviteEmail(email, teacherName, inviteToken) {
  const siteUrl = process.env.SITE_URL || 'http://localhost:5173';
  const registerLink = `${siteUrl}/register.html?token=${inviteToken}`;

  const mailOptions = {
    from: `"Bilim.uz" <${process.env.SMTP_USER}>`,
    to: email,
    subject: '📚 Bilim.uz — Sistemag\'a taklif',
    html: `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;background:#0a0a1a;color:#e2e8f0;border-radius:16px;overflow:hidden">
        <div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:32px;text-align:center">
          <h1 style="margin:0;font-size:28px;color:white">📚 Bilim.uz</h1>
          <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px">AI powered monitoring sistema</p>
        </div>
        <div style="padding:32px">
          <h2 style="color:#a5b4fc;margin:0 0 16px">Assalawma aleykum, ${teacherName}!</h2>
          <p style="color:#94a3b8;line-height:1.8;font-size:15px">
            Siz <strong style="color:white">Bilim.uz</strong> monitoring sistemasına oqıtıwshı sıpatında taklif etildińiz.
            Sistemada sabaqlarıńızdıń AI tahlilın kóre alasız, reytingińizdi baqlaysız hám usınıslar alasız.
          </p>
          <div style="text-align:center;margin:32px 0">
            <a href="${registerLink}" style="display:inline-block;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:white;text-decoration:none;padding:14px 32px;border-radius:12px;font-weight:700;font-size:16px;box-shadow:0 4px 20px rgba(99,102,241,0.4)">
              ✅ Royxattan ótiw
            </a>
          </div>
          <p style="color:#64748b;font-size:13px;text-align:center">
            Bul sıltemań 48 soat ishinde jaraqsız boladı.<br>
            Eger siz bu xattı kutpegen bolsańız, ignorirlań.
          </p>
        </div>
        <div style="padding:16px;text-align:center;border-top:1px solid #1e293b;color:#475569;font-size:12px">
          © ${new Date().getFullYear()} Bilim.uz — Barlıq huqıqlar qorǵalǵan
        </div>
      </div>
    `
  };

  try {
    const info = await getTransporter().sendMail(mailOptions);
    console.log(`📧 Taklif xatı jiberildi: ${email} (${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`📧 Email jiberiw qáteligi:`, error.message);
    // Agar SMTP ishlamasa, linkni qaytarib beramiz
    return { success: false, error: error.message, fallbackLink: registerLink };
  }
}
