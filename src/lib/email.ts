import nodemailer from "nodemailer";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

const fromEmail = process.env.EMAIL_FROM || "Grevya Interviews <onboarding@resend.dev>";

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Helper to send email via available provider (Direct SMTP / Resend -> Supabase Auth -> Dev Logger)
export async function sendEmail({
  to,
  subject,
  html,
  text,
  redirectTo,
}: {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  redirectTo?: string;
}) {
  const recipients = Array.isArray(to) ? to : [to];
  if (recipients.length === 0) return;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const targetRedirect = redirectTo || appUrl;

  // 1. Direct SMTP via Nodemailer (e.g. Brevo / Sendinblue / Gmail / AWS SES)
  // This delivers the complete custom HTML email with full scorecard, feedback & branding.
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || "587", 10),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: fromEmail,
        to: recipients.join(", "),
        subject,
        html,
        text,
      });
      console.log(`[Email Service - SMTP] Sent rich HTML email "${subject}" to:`, recipients);
      return;
    } catch (err) {
      console.warn("[Email Service - SMTP] Direct dispatch failed, trying fallback:", err);
    }
  }

  // 2. Resend API if configured
  if (resend) {
    try {
      const { data, error } = await resend.emails.send({
        from: fromEmail,
        to: recipients,
        subject,
        html,
        text,
      });
      if (error) {
        console.warn("[Email Service - Resend] Error:", error);
      } else {
        console.log("[Email Service - Resend] Rich HTML email sent:", data?.id);
        return;
      }
    } catch (err) {
      console.warn("[Email Service - Resend] Dispatch failed:", err);
    }
  }

  // 3. Supabase Auth Magic Link (Fallback: sends auth login link with redirect)
  const supabase = getSupabaseClient();
  if (supabase) {
    let sentAny = false;
    for (const recipient of recipients) {
      try {
        const { error } = await supabase.auth.signInWithOtp({
          email: recipient,
          options: {
            emailRedirectTo: targetRedirect,
            data: { subject },
          },
        });
        if (!error) {
          console.log(`[Supabase Auth] Dispatched sign-in link to ${recipient} (Redirect: ${targetRedirect})`);
          sentAny = true;
        } else {
          console.warn(`[Supabase Auth] Warning for ${recipient}:`, error.message);
        }
      } catch (sbErr: any) {
        console.warn(`[Supabase Auth] Dispatch error for ${recipient}:`, sbErr?.message || sbErr);
      }
    }
    if (sentAny) return;
  }

  // 4. Dev / Mock Log Fallback
  console.log(`[Email Service - Log Simulation]`);
  console.log(`To: ${recipients.join(", ")}`);
  console.log(`Subject: ${subject}`);
  console.log(`Body:\n${text || "(HTML Email)"}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Candidate Interview Invite Email
// ─────────────────────────────────────────────────────────────────────────────
export async function sendCandidateInviteEmail({
  candidateEmail,
  jobTitle,
  scheduledAtFormatted,
  joinUrl,
  durationMinutes,
  hostName,
}: {
  candidateEmail: string;
  jobTitle: string;
  scheduledAtFormatted?: string;
  joinUrl: string;
  durationMinutes?: number | null;
  hostName?: string;
}) {
  const scheduleLine = scheduledAtFormatted
    ? `<p style="margin: 8px 0; font-size: 15px; color: #334155;"><strong>Date & Time:</strong> ${scheduledAtFormatted}</p>`
    : `<p style="margin: 8px 0; font-size: 15px; color: #334155;"><strong>Schedule:</strong> Instant / On-Demand Live Session</p>`;

  const durationLine = durationMinutes
    ? `<p style="margin: 8px 0; font-size: 15px; color: #334155;"><strong>Estimated Duration:</strong> ${durationMinutes} minutes</p>`
    : "";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #FAF9F6; color: #0F172A;">
      <div style="background-color: #ffffff; border: 1px solid #E5E0D8; border-radius: 16px; padding: 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="margin-bottom: 20px;">
          <div style="display: inline-block; background-color: #02A4EF; color: #ffffff; padding: 6px 12px; border-radius: 8px; font-weight: 800; font-size: 14px;">Grevya</div>
        </div>
        
        <h1 style="font-size: 22px; font-weight: 800; color: #0F172A; margin: 0 0 12px;">You're Invited to an AI Video Interview</h1>
        <p style="font-size: 15px; color: #475569; line-height: 1.6; margin: 0 0 20px;">
          ${hostName ? `<strong>${hostName}</strong> has` : "The hiring team has"} scheduled an interview assessment with you for the position of <strong>${jobTitle}</strong> on Grevya.
        </p>

        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px; margin: 20px 0;">
          <p style="margin: 4px 0; font-size: 15px; color: #334155;"><strong>Role:</strong> ${jobTitle}</p>
          ${scheduleLine}
          ${durationLine}
        </div>

        <div style="margin: 28px 0; text-align: center;">
          <a href="${joinUrl}" style="display: inline-block; background-color: #02A4EF; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 30px; font-weight: 700; font-size: 15px; box-shadow: 0 4px 10px rgba(2, 164, 239, 0.3);">
            Join Interview Room
          </a>
        </div>

        <p style="font-size: 13px; color: #64748B; line-height: 1.5; margin: 24px 0 0; border-top: 1px solid #E2E8F0; padding-top: 16px;">
          <strong>Preparation Tip:</strong> Please ensure your webcam and microphone permissions are enabled. You can log into your candidate portal to run a device pre-flight check before the interview starts.
        </p>

        <p style="font-size: 12px; color: #94A3B8; margin-top: 12px; word-break: break-all;">
          Direct Link: <a href="${joinUrl}" style="color: #02A4EF;">${joinUrl}</a>
        </p>
      </div>
    </div>
  `;

  await sendEmail({
    to: candidateEmail,
    subject: `Interview Invitation: ${jobTitle} Assessment — Grevya`,
    html,
    text: `You are invited to interview for ${jobTitle}. Scheduled: ${scheduledAtFormatted || "Instant"}. Join here: ${joinUrl}`,
    redirectTo: joinUrl,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Co-Host HR Invite Email
// ─────────────────────────────────────────────────────────────────────────────
export async function sendCoHostInviteEmail({
  coHostEmail,
  jobTitle,
  scheduledAtFormatted,
  hostUrl,
  hostName,
}: {
  coHostEmail: string;
  jobTitle: string;
  scheduledAtFormatted?: string;
  hostUrl: string;
  hostName?: string;
}) {
  const scheduleLine = scheduledAtFormatted
    ? `<p style="margin: 8px 0; font-size: 15px; color: #334155;"><strong>Date & Time:</strong> ${scheduledAtFormatted}</p>`
    : `<p style="margin: 8px 0; font-size: 15px; color: #334155;"><strong>Schedule:</strong> Live Room</p>`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #FAF9F6; color: #0F172A;">
      <div style="background-color: #ffffff; border: 1px solid #E5E0D8; border-radius: 16px; padding: 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="margin-bottom: 20px;">
          <div style="display: inline-block; background-color: #02A4EF; color: #ffffff; padding: 6px 12px; border-radius: 8px; font-weight: 800; font-size: 14px;">Grevya Recruiter</div>
        </div>
        
        <h1 style="font-size: 22px; font-weight: 800; color: #0F172A; margin: 0 0 12px;">You've Been Added as Co-Host Interviewer</h1>
        <p style="font-size: 15px; color: #475569; line-height: 1.6; margin: 0 0 20px;">
          ${hostName ? `<strong>${hostName}</strong> has` : "An interviewer has"} invited you as a co-host for the upcoming assessment for <strong>${jobTitle}</strong>.
        </p>

        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px; margin: 20px 0;">
          <p style="margin: 4px 0; font-size: 15px; color: #334155;"><strong>Position:</strong> ${jobTitle}</p>
          ${scheduleLine}
          <p style="margin: 8px 0; font-size: 15px; color: #334155;"><strong>Permissions:</strong> Full Host & Evaluator Access</p>
        </div>

        <div style="margin: 28px 0; text-align: center;">
          <a href="${hostUrl}" style="display: inline-block; background-color: #0F172A; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 30px; font-weight: 700; font-size: 15px; box-shadow: 0 4px 10px rgba(15, 23, 42, 0.2);">
            Open Recruiter Room
          </a>
        </div>

        <p style="font-size: 12px; color: #94A3B8; margin-top: 20px; word-break: break-all;">
          Host Room Link: <a href="${hostUrl}" style="color: #02A4EF;">${hostUrl}</a>
        </p>
      </div>
    </div>
  `;

  await sendEmail({
    to: coHostEmail,
    subject: `Co-Host Invitation: ${jobTitle} Interview Session — Grevya`,
    html,
    text: `You have been added as co-host for ${jobTitle}. Host link: ${hostUrl}`,
    redirectTo: hostUrl,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Candidate Evaluation Result & Feedback Email
// ─────────────────────────────────────────────────────────────────────────────
export async function sendCandidateResultEmail({
  candidateEmail,
  jobTitle,
  decision,
  overallScore,
  candidateFeedback,
  strengths,
  gaps,
  reportUrl,
}: {
  candidateEmail: string;
  jobTitle: string;
  decision: "HIRE" | "HOLD" | "REJECT";
  overallScore: number;
  candidateFeedback: string;
  strengths?: string[];
  gaps?: string[];
  reportUrl?: string;
}) {
  const decisionBadgeColor =
    decision === "HIRE" ? "#059669" : decision === "HOLD" ? "#D97706" : "#DC2626";

  const strengthsList =
    strengths && strengths.length > 0
      ? `
        <div style="margin: 16px 0;">
          <h3 style="font-size: 14px; font-weight: 700; color: #059669; margin: 0 0 8px;">Key Strengths Identified:</h3>
          <ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #334155; line-height: 1.6;">
            ${strengths.map((s) => `<li>${s}</li>`).join("")}
          </ul>
        </div>
      `
      : "";

  const gapsList =
    gaps && gaps.length > 0
      ? `
        <div style="margin: 16px 0;">
          <h3 style="font-size: 14px; font-weight: 700; color: #D97706; margin: 0 0 8px;">Growth & Improvement Areas:</h3>
          <ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #334155; line-height: 1.6;">
            ${gaps.map((g) => `<li>${g}</li>`).join("")}
          </ul>
        </div>
      `
      : "";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #FAF9F6; color: #0F172A;">
      <div style="background-color: #ffffff; border: 1px solid #E5E0D8; border-radius: 16px; padding: 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="margin-bottom: 20px;">
          <div style="display: inline-block; background-color: #02A4EF; color: #ffffff; padding: 6px 12px; border-radius: 8px; font-weight: 800; font-size: 14px;">Grevya Assessment</div>
        </div>
        
        <h1 style="font-size: 22px; font-weight: 800; color: #0F172A; margin: 0 0 12px;">Your Interview Results for ${jobTitle}</h1>
        <p style="font-size: 15px; color: #475569; line-height: 1.6; margin: 0 0 20px;">
          The evaluation for your technical assessment has been finalized. Here is your summary feedback dossier.
        </p>

        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 20px; margin: 20px 0;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <span style="font-size: 14px; font-weight: 700; color: #475569;">Overall Evaluation Score:</span>
            <span style="font-size: 20px; font-weight: 800; color: #02A4EF;">${overallScore}/100</span>
          </div>

          <div style="margin-top: 14px; padding-top: 14px; border-top: 1px solid #E2E8F0;">
            <span style="font-size: 14px; font-weight: 700; color: #0F172A; display: block; margin-bottom: 6px;">Interviewer Feedback:</span>
            <p style="font-size: 14px; color: #334155; line-height: 1.6; margin: 0; white-space: pre-wrap;">${candidateFeedback}</p>
          </div>

          ${strengthsList}
          ${gapsList}
        </div>

        ${
          reportUrl
            ? `
          <div style="margin: 28px 0; text-align: center;">
            <a href="${reportUrl}" style="display: inline-block; background-color: #02A4EF; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 30px; font-weight: 700; font-size: 15px; box-shadow: 0 4px 10px rgba(2, 164, 239, 0.3);">
              View Complete Candidate Report
            </a>
          </div>
        `
            : ""
        }

        <p style="font-size: 13px; color: #64748B; line-height: 1.5; margin: 24px 0 0; border-top: 1px solid #E2E8F0; padding-top: 16px;">
          You can also access this evaluation at any time on your <a href="${process.env.NEXT_PUBLIC_APP_URL || ""}/candidate/dashboard" style="color: #02A4EF; font-weight: 600;">Candidate Dashboard</a>.
        </p>
      </div>
    </div>
  `;

  await sendEmail({
    to: candidateEmail,
    subject: `Interview Assessment Results: ${jobTitle} — Grevya`,
    html,
    text: `Your interview assessment results for ${jobTitle} are available. Overall score: ${overallScore}/100. Feedback: ${candidateFeedback}`,
    redirectTo: reportUrl,
  });
}
