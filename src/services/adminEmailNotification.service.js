
import { sendEmail } from "./email.service.js";
import { emailLayout } from "../templates/emailTemplate.js";

const ADMIN_EMAIL = "paintmarket.ng@gmail.com";

export const sendAdminEmailNotification = async ({
  title,
  subtitle,
  subject,
  details,
}) => {
  try {
    const rows = Object.entries(details || {})
      .map(
        ([label, value]) => `
          <tr>
            <td style="padding:10px;border-bottom:1px solid #eee;">
              <strong>${label}</strong>
            </td>
            <td style="padding:10px;border-bottom:1px solid #eee;">
              ${value || "Not provided"}
            </td>
          </tr>
        `
      )
      .join("");

    const html = emailLayout({
      title,
      subtitle,
      content: `
        <table style="width:100%;border-collapse:collapse;margin-top:20px;">
          ${rows}
        </table>
      `,
      buttonText: "Open Paint Domain Admin",
      buttonLink: `${process.env.FRONTEND_URL}/login`,
    });

    const result = await sendEmail({
      to: ADMIN_EMAIL,
      subject,
      html,
    });

    if (result?.error) {
      throw new Error(result.error.message || "Email delivery failed");
    }

    console.log(`Admin email notification sent: ${subject}`);
    return result;
  } catch (error) {
    console.error("Admin email notification failed:", error.message);
    throw error;
  }
};
