import type { ChannelModeId } from "../types/editor";

// Procedural dual-cam YouTube demo reel covering football plus comedy/challenge styles
// so users can preview pacing, speed ramping, facecam, and overlays immediately.

export const DEMO_DURATION = 60;

export function drawDemoSourceFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  channelMode: ChannelModeId = "football"
) {
  const t = ((time % DEMO_DURATION) + DEMO_DURATION) % DEMO_DURATION;
  const sceneIndex = Math.floor(t / 15);
  const localT = t - sceneIndex * 15;

  if (channelMode !== "football") {
    drawChannelModeDemoScene(ctx, width, height, t, sceneIndex, localT, channelMode);
    return;
  }

  // Football pitch / menu backdrop depending on scene
  const grad = ctx.createLinearGradient(0, 0, width, height);
  if (sceneIndex === 1) {
    // Lineup tactics board
    grad.addColorStop(0, "#0F172A");
    grad.addColorStop(0.5, "#1E293B");
    grad.addColorStop(1, "#3F1219");
  } else if (sceneIndex === 2) {
    // League table broadcast screen
    grad.addColorStop(0, "#180A14");
    grad.addColorStop(0.5, "#2A1220");
    grad.addColorStop(1, "#111827");
  } else {
    // PES Match Pitch view
    grad.addColorStop(0, "#0B3A26");
    grad.addColorStop(0.5, "#125437");
    grad.addColorStop(1, "#092D1E");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (sceneIndex === 0 || sceneIndex === 3) {
    // Pitch stripes & lines
    const stripeCount = 10;
    const sw = width / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      if (i % 2 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.035)";
        ctx.fillRect(i * sw, 0, sw, height);
      }
    }
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = Math.max(2, width * 0.0025);
    ctx.strokeRect(width * 0.06, height * 0.14, width * 0.88, height * 0.74);
    ctx.beginPath();
    ctx.moveTo(width / 2, height * 0.14);
    ctx.lineTo(width / 2, height * 0.88);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(width / 2, height * 0.51, Math.min(width, height) * 0.14, 0, Math.PI * 2);
    ctx.stroke();

    // Animated ball arc (goal celebration feel)
    const bp = (localT % 5) / 5;
    const bx = width * (0.18 + bp * 0.68);
    const by = height * (0.56 - Math.sin(bp * Math.PI) * 0.22);
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.arc(bx, by, Math.min(width, height) * 0.022, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Broadcast Scorebug top-left
    const sbW = Math.round(width * 0.28);
    const sbH = Math.round(height * 0.078);
    ctx.fillStyle = "rgba(9, 11, 16, 0.88)";
    ctx.beginPath();
    ctx.roundRect(width * 0.03, height * 0.04, sbW, sbH, 8);
    ctx.fill();
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(width * 0.03, height * 0.04, 8, sbH);
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#F8FAFC";
    ctx.font = `700 ${Math.round(sbH * 0.44)}px "JetBrains Mono", monospace`;
    ctx.fillText(sceneIndex === 3 ? "MUN 3 - 2 RIV" : "MUN 2 - 1 RIV", width * 0.055, height * 0.04 + sbH / 2);

    // Goal highlight text
    ctx.save();
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.fillStyle = sceneIndex === 3 ? "#FBBF24" : "#F8FAFC";
    ctx.font = `800 ${Math.round(Math.min(width, height) * 0.072)}px "Vazirmatn", sans-serif`;
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 16;
    ctx.fillText(
      sceneIndex === 3 ? "گل دقیقه ۹۰ و کامبک!" : "صحنه گل و هیجان بازی",
      width / 2,
      height * 0.48
    );
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "rgba(241,245,249,0.85)";
    ctx.font = `500 ${Math.round(Math.min(width, height) * 0.032)}px "Vazirmatn", sans-serif`;
    ctx.fillText(
      "فیلم نمونه بازی فوتبال — ویدیوی اصلی ۳ ساعته خود را آپلود کنید",
      width / 2,
      height * 0.58
    );
    ctx.restore();
  } else if (sceneIndex === 1) {
    // Lineup board visual
    ctx.save();
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.fillStyle = "#F8FAFC";
    ctx.font = `800 ${Math.round(Math.min(width, height) * 0.058)}px "Vazirmatn", sans-serif`;
    ctx.fillText("ترکیب تیم — شیاطین سرخ (4-2-3-1)", width / 2, height * 0.16);
    ctx.restore();

    const dots = [
      [0.5, 0.78], [0.26, 0.62], [0.42, 0.65], [0.58, 0.65], [0.74, 0.62],
      [0.4, 0.49], [0.6, 0.49], [0.28, 0.36], [0.5, 0.38], [0.72, 0.36], [0.5, 0.25],
    ];
    dots.forEach(([px, py], i) => {
      const x = width * px;
      const y = height * py + Math.sin(t * 2 + i) * 3;
      ctx.fillStyle = i === 0 ? "#F59E0B" : "#DC2626";
      ctx.beginPath();
      ctx.arc(x, y, Math.min(width, height) * 0.032, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  } else {
    // League table visual
    ctx.save();
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.fillStyle = "#FBBF24";
    ctx.font = `800 ${Math.round(Math.min(width, height) * 0.058)}px "Vazirmatn", sans-serif`;
    ctx.fillText("جدول لیگ — نبرد برای قهرمانی", width / 2, height * 0.17);

    const rows = [
      { rank: "۱", team: "منچستر یونایتد", pts: "64" },
      { rank: "۲", team: "تیم رقیب اول", pts: "62" },
      { rank: "۳", team: "تیم رقیب دوم", pts: "59" },
      { rank: "۴", team: "تیم رقیب سوم", pts: "55" },
    ];
    rows.forEach((r, idx) => {
      const y = height * (0.31 + idx * 0.125);
      const rw = width * 0.62;
      const rx = (width - rw) / 2;
      ctx.fillStyle = idx === 0 ? "rgba(220,38,38,0.45)" : "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.roundRect(rx, y, rw, height * 0.095, 10);
      ctx.fill();
      ctx.fillStyle = "#F8FAFC";
      ctx.textAlign = "right";
      ctx.font = `700 ${Math.round(Math.min(width, height) * 0.036)}px "Vazirmatn", sans-serif`;
      ctx.fillText(`${r.rank}.  ${r.team}`, rx + rw - 24, y + height * 0.048);
      ctx.textAlign = "left";
      ctx.font = `700 ${Math.round(Math.min(width, height) * 0.036)}px "JetBrains Mono", monospace`;
      ctx.fillText(`${r.pts} pts`, rx + 24, y + height * 0.048);
    });
    ctx.restore();
  }
}

function drawChannelModeDemoScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  sceneIndex: number,
  localT: number,
  mode: Exclude<ChannelModeId, "football">
) {
  const palettes: Record<Exclude<ChannelModeId, "football">, [string, string, string, string]> = {
    general: ["#241812", "#3A2419", "#120C09", "#F59E0B"],
    boardgame: ["#0C192C", "#162A44", "#09131F", "#38BDF8"],
    eating: ["#2A0F14", "#4A1822", "#14080B", "#FB7185"],
    jokes: ["#1C1333", "#2E1E4F", "#0E0A19", "#A78BFA"],
    shopping: ["#07241D", "#0E3D31", "#051410", "#34D399"],
    dubbing: ["#2A1024", "#3D1734", "#120810", "#F472B6"],
    vlog: ["#231A09", "#3B2C10", "#110D05", "#FBBF24"],
    reaction: ["#082329", "#0E3B46", "#051418", "#22D3EE"],
    podcast: ["#141530", "#222454", "#0A0B1A", "#818CF8"],
    tech: ["#0A192F", "#122B4E", "#060F1C", "#38BDF8"],
    horror: ["#1C0A0A", "#331111", "#0A0404", "#EF4444"],
    cooking: ["#2A1508", "#47240E", "#140A04", "#FB923C"],
    comedy: ["#241C08", "#40310E", "#110D04", "#FACC15"],
  };

  const titles: Record<Exclude<ChannelModeId, "football">, string[]> = {
    general: ["قلاب سریع ۳ ثانیه اول", "ریتم تند و برش‌های هوشمند", "اوج و موشن‌گرافیک!", "جمع‌بندی جذاب"],
    boardgame: ["شروع بازی و چیدن مهره‌ها", "کل‌کل و بلوف سنگین!", "نوبت سرنوشت‌ساز", "برد باورنکردنی!"],
    eating: ["شمارش معکوس ۳، ۲، ۱!", "رقابت پرسرعت خوردن", "لحظه سوتی و جا موندن!", "اعلام برنده چالش"],
    jokes: ["شروع جوک‌های چرت!", "سکوت معذب‌کننده...", "انفجار خنده دونفره!", "نتیجه نهایی چالش"],
    shopping: ["تعیین بودجه چالش", "گشت‌وگذار سریع در مغازه", "مقایسه فاکتور و قیمت", "برنده بهترین خرید"],
    dubbing: ["صحنه اول فیلم کوتاه", "دیالوگ طنز غیرمنتظره", "اوج صداگذاری دراماتیک", "پشت‌صحنه خنده‌ها"],
    vlog: ["شروع روز و معرفی", "تایم‌لپس مسیر", "لحظه صمیمی و خنده‌دار", "جمع‌بندی روز"],
    reaction: ["شروع بررسی ویدیو", "شوک و واکنش بزرگ!", "تحلیل و کامنتری طنز", "امتیاز نهایی"],
    podcast: ["سؤال اصلی قسمت", "داستان جذاب", "نکته طلایی گفتگو", "جمع‌بندی نهایی"],
    tech: ["نتیجه تست در شروع", "آنباکس و طراحی", "مقایسه عملکرد", "ارزش خرید نهایی"],
    horror: ["شروع ماجرای رازآلود", "سرنخ اول", "اوج تعلیق!", "پایان ضربه‌دار"],
    cooking: ["نمایش غذای نهایی", "تایم‌لپس آماده‌سازی", "پخت و حرارت", "تست طعم و امتیاز"],
    comedy: ["قلاب و ستاپ پانچ‌لاین", "زوم شوک روی سوتی!", "انفجار خنده و میم", "فریز سیاه‌سفید پایانی"],
  };

  const [c1, c2, c3, accent] = palettes[mode];
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.55, c2);
  grad.addColorStop(1, c3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric studio grid/decor
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1.5;
  const step = Math.round(width / 10);
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  ctx.restore();

  // Animated indicator shape suited to mode
  const pulse = Math.sin(t * 2.8) * 8;
  ctx.save();
  if (mode === "eating") {
    // Live timer pill top-left
    const sec = Math.floor(localT + sceneIndex * 15);
    const label = `00:${String(sec).padStart(2, "0")}`;
    ctx.fillStyle = "rgba(9,11,16,0.85)";
    ctx.beginPath();
    ctx.roundRect(width * 0.04, height * 0.05, width * 0.2, height * 0.09, 10);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.round(height * 0.048)}px "JetBrains Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, width * 0.14, height * 0.095);
  } else if (mode === "shopping") {
    // Budget comparison bars
    const bw1 = width * (0.24 + Math.sin(t * 0.8) * 0.04);
    const bw2 = width * (0.16 + Math.cos(t * 0.9) * 0.03);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.roundRect(width * 0.15, height * 0.72, width * 0.3, height * 0.06, 8);
    ctx.roundRect(width * 0.55, height * 0.72, width * 0.3, height * 0.06, 8);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(width * 0.15, height * 0.72, bw1, height * 0.06, 8);
    ctx.roundRect(width * 0.55, height * 0.72, bw2, height * 0.06, 8);
    ctx.fill();
  } else if (mode === "dubbing") {
    // Subtle cinema bars & audio waveform
    const barH = height * 0.08;
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
    for (let i = 0; i < 18; i++) {
      const h = Math.abs(Math.sin(t * 6 + i * 0.65)) * height * 0.09 + 8;
      ctx.fillStyle = `${accent}AA`;
      ctx.fillRect(width * 0.25 + i * (width * 0.028), height * 0.72 - h / 2, width * 0.015, h);
    }
  } else if (mode === "boardgame") {
    // Animated dice cards
    ctx.translate(width * 0.18, height * 0.24 + pulse * 0.4);
    ctx.rotate(Math.sin(t) * 0.08);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-36, -48, 72, 96, 12);
    ctx.fill();
    ctx.stroke();
  } else {
    // Comedy spotlight circle
    const spotlight = ctx.createRadialGradient(width / 2, height * 0.45, 20, width / 2, height * 0.45, width * 0.45 + pulse);
    spotlight.addColorStop(0, `${accent}33`);
    spotlight.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = spotlight;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();

  // Headline & subtitle
  ctx.save();
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#F8FAFC";
  ctx.font = `800 ${Math.round(Math.min(width, height) * 0.068)}px "Vazirmatn", sans-serif`;
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 16;
  ctx.fillText(titles[mode][sceneIndex % 4], width / 2, height * 0.44);
  ctx.shadowColor = "transparent";
  ctx.fillStyle = accent;
  ctx.font = `600 ${Math.round(Math.min(width, height) * 0.032)}px "Vazirmatn", sans-serif`;
  ctx.fillText("ویدیوی نمونه چالش — فایل اصلی خودتان را آپلود کنید", width / 2, height * 0.56);
  ctx.restore();
}

export function drawDemoFacecamFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number
) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#1E1B2E");
  g.addColorStop(1, "#3A1C2A");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Warm studio desk glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.85, 4, w * 0.5, h * 0.85, w * 0.65);
  glow.addColorStop(0, "rgba(245, 158, 11, 0.32)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Two stylized reaction silhouettes (user + friend)
  const bob1 = Math.sin(time * 3.8) * 3;
  const bob2 = Math.cos(time * 3.2) * 3;
  const drawPerson = (cx: number, by: number, shirt: string) => {
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.ellipse(cx, by + h * 0.24, w * 0.19, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#E2B59A";
    ctx.beginPath();
    ctx.arc(cx, by, Math.min(w, h) * 0.17, 0, Math.PI * 2);
    ctx.fill();
    // Hair
    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.arc(cx, by - Math.min(w, h) * 0.04, Math.min(w, h) * 0.17, Math.PI, 0);
    ctx.fill();
  };

  drawPerson(w * 0.34, h * 0.48 + bob1, "#B91C1C");
  drawPerson(w * 0.67, h * 0.5 + bob2, "#1D4ED8");

  ctx.save();
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = `700 ${Math.max(10, Math.round(h * 0.12))}px "Vazirmatn", sans-serif`;
  ctx.fillText("فیس‌کم شما و دوستتون", w / 2, h * 0.89);
  ctx.restore();
}
