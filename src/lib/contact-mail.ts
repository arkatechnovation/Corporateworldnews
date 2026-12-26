import nodemailer from "nodemailer";
import { z } from "zod";
import type { contactMessages } from "@/db/schema";

export function contactTransport() {
  const host = process.env.EMAIL_SERVER_HOST;
  const port = Number(process.env.EMAIL_SERVER_PORT || 587);
  const user = process.env.EMAIL_SERVER_USER;
  const pass = process.env.EMAIL_SERVER_PASSWORD;
  if (!host || !user || !pass || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Incomplete SMTP configuration");
  }
  return nodemailer.createTransport({
    host, port, auth: { user, pass },
    secure: port === 465,
    requireTLS: port !== 465,
    connectionTimeout: 8000,
    greetingTimeout: 25000,
    socketTimeout: 30000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}

type Inquiry = Pick<typeof contactMessages.$inferSelect, "id" | "name" | "email" | "subject" | "message">;

export async function notifyContactInbox(inquiry: Inquiry) {
  const from = z.email().parse(process.env.EMAIL_FROM || process.env.EMAIL_SERVER_USER);
  const to = z.email().parse(process.env.CONTACT_INBOX || from);
  const replyTo = z.email().parse(inquiry.email);
  const subject = inquiry.subject.replace(/[\r\n]/g, " ");
  await contactTransport().sendMail({
    from: { name: "Corporate World News", address: from },
    to,
    replyTo,
    subject: `Contact enquiry #${inquiry.id} — ${subject}`,
    text: `From: ${inquiry.name} <${replyTo}>\nSubject: ${subject}\n\n${inquiry.message}`,
  });
}
