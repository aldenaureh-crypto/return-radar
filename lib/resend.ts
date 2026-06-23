import { Resend } from 'resend';

function getResend() {
  return new Resend(process.env.RESEND_API_KEY!);
}

export async function sendEmail({
  to,
  subject,
  html,
  fromName,
}: {
  to: string;
  subject: string;
  html: string;
  fromName: string;
}) {
  return getResend().emails.send({
    from: `${fromName} <noreply@returnradar.app>`,
    to,
    subject,
    html,
  });
}
