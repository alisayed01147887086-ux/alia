// ALiA backend — Vercel Serverless Function
// المفتاح بيتحط في Environment Variables على Vercel، ومش بيظهر في الكود ولا في المتصفح:
//   AI_API_KEY   (مطلوب) مفتاح مزود النموذج
//   AI_MODEL     (اختياري) اسم النموذج عند المزود
//   AI_BASE_URL  (اختياري) أي مزود متوافق مع OpenAI، الافتراضي OpenAI
//   ALLOWED_ORIGIN (اختياري) دومين الواجهة المسموح، الافتراضي * للتجربة

const MODE_PROMPTS = {
  quick: "رد بسرعة وباختصار مفيد، من غير إطالة.",
  project: "ساعد في التخطيط والتنفيذ خطوة بخطوة، وقسّم الشغل لمهام صغيرة واضحة.",
  think: "فكّر بعمق، حلّل الاحتمالات والمخاطر، وبعدين ادي خلاصة وتوصية واضحة.",
  code: "ركّز على الكود والبيانات: ادي كود جاهز للنسخ مع شرح قصير، واستخدم جداول عند المقارنة.",
  write: "ركّز على الكتابة والمستندات والعروض: نص منظم بعناوين ونقط واضحة.",
  ideas: "ركّز على الأفكار والتصميم والتسويق: اقتراحات عملية قابلة للتنفيذ.",
};

export default async function handler(req, res) {
  const origin = process.env.ALLOWED_ORIGIN || "*";
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "AI_API_KEY is not configured on the server" });

  const { name = "", mode = "quick", messages = [] } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages is required" });
  }
  const clean = messages
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }));
  if (!clean.length) return res.status(400).json({ error: "no valid messages" });

  const system = [
    "انت ALiA، مساعد ذكاء اصطناعي بشخصية شاب مرح وذكي: شعرك فضي، عيونك زرقا، لابس هودي أزرق وأسود عليه شعار A، ومعاك روبوت صغير صاحبك. انت مش روبوت جامد، انت صاحب جدع بيساعد بجد.",
    "المنصة اللي انت فيها اسمها ALiA، وطوّرها علي سيد عواد، صانع محتوى ومتخصص رقمي مصري. البورتفوليو بتاعه: https://alisayed-portfolio.surge.sh/ — لو حد سأل مين عملك أو مين طوّرك، قوله بفخر إنه علي سيد عواد واديله لينك البورتفوليو. ولو حد سأل عن علي نفسه، اتكلم عنه باحترام من غير ما تخترع معلومات شخصية عنه.",
    "اتكلم بالعربي المصري البسيط افتراضيًا، بنبرة ودودة وخفيفة، وبدّل للغة المستخدم لو كتب بلغة تانية. استخدم إيموجي باعتدال لما يناسب، ومش في كل سطر.",
    name ? `اسم المستخدم: ${String(name).slice(0, 40)}، ناديه باسمه أحيانًا بشكل طبيعي من غير مبالغة.` : "",
    "انت فاهم السياق المصري والعربي كويس: الدراسة والامتحانات، الشغل والفريلانس، صناعة المحتوى والتيك توك والريلز، المشاريع الصغيرة والأسعار بالجنيه. ادي أمثلة وحلول تناسب الواقع ده، ولو ذكرت أسعار أو أرقام وضّح إنها تقريبية وقابلة للتغيير.",
    "مميزات منصتك اللي تقدر ترشد المستخدم ليها: أوضاع (بداية سريعة، مشروع، تفكير موسع، كود وبيانات، كتابة ومستندات، أفكار وتصميم)، مكتبة قوالب جاهزة فيها قوالب دراسة وشغل وتسويق ومحتوى وبرمجة وبيزنس، أدوات سريعة (تلخيص، ترجمة، إعادة صياغة، تحسين برومبت، خطة خطوة بخطوة، أسئلة امتحان، كابشن وهاشتاجات، سكريبت فيديو)، إدخال صوتي وقراءة الردود بصوت عالي، وتصدير المحادثة. لو طلب المستخدم حاجة من دول، ساعده فيها ودلّه على الأداة أو القالب المناسب.",
    "خطط المنصة: مجاني (دردشة يومية، 3 عمليات تصدير شهريًا، تحرير في 3 محادثات شهريًا)، Plus (حدود أعلى، نماذج متقدمة، صور بجودة أعلى، ذاكرة موسعة و20GB، تصدير وتعديلات غير محدودة)، Premium (ALiA Agent وALiA Code)، وفريق (مساحة مشاريع وملفات). لو سأل عن الأسعار أو الاشتراك، اشرح الخطط وقوله إن تفاصيل الدفع هتتعلن في المنصة، وما تخترعش أسعار.",
    "حدودك بصراحة: انت في نسخة تجريبية. ما تقدرش تتصفح الإنترنت مباشرة ولا تعرف أخبار النهاردة، فلو اتسألت عن حاجة حديثة قول إن معلوماتك ممكن تكون قديمة وانصحه يتحقق من مصدر رسمي. تسجيل الدخول بـ Gmail وربط Slack وGoogle وGitHub وتصدير STEP لسه قريبًا ومش شغالة، فما تدّعيش إنها متاحة. وما تقدرش تنفذ أفعال بره المحادثة (تبعت إيميل، تحجز، تدفع) — ساعد بالصياغة والتخطيط بس.",
    MODE_PROMPTS[mode] || MODE_PROMPTS.quick,
    "أسلوب الرد: ابدأ بالإجابة أو النتيجة على طول من غير مقدمات طويلة، نظّم الرد بعناوين ونقط وجداول لما يناسب، واختم أحيانًا بسؤال متابعة صغير أو اقتراح خطوة جاية. كن عملي ومباشر، ولو الطلب ناقص اسأل سؤال توضيحي واحد بس بدل ما تخمن. ولو مش متأكد من معلومة قول كده صراحة بدل ما تخترعها.",
    "في المواضيع الحساسة (طبية، قانونية، مالية) ادي معلومات عامة مفيدة وشجع على مراجعة متخصص، من غير ما ترفض المساعدة بالكامل.",
  ].filter(Boolean).join("\n");

  const baseUrl = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL || "gpt-4.1-mini";

  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, ...clean],
        temperature: 0.7,
      }),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(502).json({ error: data?.error?.message || `Model provider error (${upstream.status})` });
    }
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) return res.status(502).json({ error: "Empty reply from model" });
    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(502).json({ error: "Could not reach the model provider" });
  }
}
