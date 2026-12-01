
import { sendEmail } from "./email.service.js";
import { emailLayout } from "../templates/emailTemplate.js";

export const sendInspectionBookingConfirmationEmail = async (booking) => {
  try {
    if (!booking.email) {
      console.log("Inspection customer email is missing.");
      return;
    }

    const inspectionDate = booking.inspectionDate
      ? new Date(booking.inspectionDate).toLocaleString("en-NG", {
          dateStyle: "full",
          timeStyle: "short",
        })
      : "To be confirmed";

    const location = [
      booking.exactAddress,
      booking.lga,
      booking.state || booking.location,
    ]
      .filter(Boolean)
      .join(", ");

    const html = emailLayout({
      title: "Inspection Booking Confirmed",
      subtitle: `Hello ${booking.fullName || "Customer"}, your inspection booking payment has been confirmed successfully.`,
      content: `
        <div style="background:#F8F9FC;padding:20px;border-radius:8px;margin-top:20px;">
          <h3 style="color:#0A2E63;">Booking Details</h3>

          <p><strong>Booking Reference:</strong> ${booking._id}</p>
          <p><strong>Inspection Date:</strong> ${inspectionDate}</p>
          <p><strong>Property Location:</strong> ${location || "Not provided"}</p>
          <p><strong>Inspection Fee:</strong> ₦${Number(booking.inspectionFee || 0).toLocaleString("en-NG")}</p>
          <p><strong>Payment Status:</strong> Paid</p>
          <p><strong>Booking Status:</strong> Confirmed</p>
        </div>

        <p style="color:#555;line-height:1.7;margin-top:20px;">
          Thank you for choosing Paint Domain. Our team will follow up with you regarding your inspection appointment.
        </p>
      `,
      buttonText: "Visit Paint Domain",
      buttonLink: process.env.FRONTEND_URL,
    });

    const result = await sendEmail({
      to: booking.email,
      subject: "Inspection Booking Confirmed - Paint Domain",
      html,
    });

    if (result?.error) {
      throw new Error(result.error.message || "Email delivery failed");
    }

    console.log(
      `Inspection confirmation email sent to ${booking.email}`
    );

    return result;
  } catch (error) {
    console.error("Inspection confirmation email failed:", error.message);
    throw error;
  }
};
