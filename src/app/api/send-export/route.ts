function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

type Attachment = {
  filename: string;
  base64: string;
};

type Body = {
  email?: string;
  filenameBase?: string;
  pdf?: Attachment | null;
  md?: Attachment | null;
};

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Body | null;
  const email = body?.email?.toString() ?? "";

  if (!isEmail(email)) {
    return new Response("Invalid email.", { status: 400 });
  }

  const sendgridApiKey = process.env.SENDGRID_API_KEY ?? "";
  const fromEmail = process.env.SENDGRID_FROM_EMAIL ?? "";

  if (!sendgridApiKey || !fromEmail) {
    return new Response(
      "Email sending is not configured. Set SENDGRID_API_KEY and SENDGRID_FROM_EMAIL.",
      { status: 501 }
    );
  }

  // Use eval(require) so bundlers don't try to statically analyze nodemailer.
  // eslint-disable-next-line no-eval
  const nodeRequire = eval("require") as (id: string) => any;
  const nodemailer = nodeRequire("nodemailer") as typeof import("nodemailer");

  const transporter = nodemailer.createTransport({
    host: process.env.SENDGRID_SMTP_HOST ?? "smtp.sendgrid.net",
    port: Number(process.env.SENDGRID_SMTP_PORT ?? "587"),
    secure: false,
    auth: {
      user: process.env.SENDGRID_SMTP_USER ?? "apikey",
      pass: process.env.SENDGRID_SMTP_PASS ?? sendgridApiKey,
    },
  });

  const attachments: Array<{ filename: string; content: string; encoding: string }> =
    [];
  if (body?.pdf?.filename && body?.pdf?.base64) {
    attachments.push({
      filename: body.pdf.filename,
      content: body.pdf.base64,
      encoding: "base64",
    });
  }
  if (body?.md?.filename && body?.md?.base64) {
    attachments.push({
      filename: body.md.filename,
      content: body.md.base64,
      encoding: "base64",
    });
  }

  if (!attachments.length) {
    return new Response("No files provided.", { status: 400 });
  }

  await transporter.sendMail({
    from: fromEmail,
    to: email,
    subject: `AI Career Tailor export: ${body?.filenameBase ?? "files"}`,
    text: "Attached are your exported files from AI Career Tailor.",
    attachments,
  });

  return Response.json({ ok: true });
}

