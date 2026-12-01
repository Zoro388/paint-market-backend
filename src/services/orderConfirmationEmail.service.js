
import { sendEmail } from "./email.service.js";
import { emailLayout } from "../templates/emailTemplate.js";
import { generateOrderInvoicePdf } from "./invoicePdf.service.js";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

export const sendOrderConfirmationEmail = async (order) => {
  try {
    if (!order.email) {
      console.log("Order customer email is missing.");
      return;
    }

    const items = (order.orderedProducts || [])
      .map(
        (item) => `
          <tr>
            <td style="padding:10px;border-bottom:1px solid #eee;">
              ${escapeHtml(item.productName)}
            </td>
            <td style="padding:10px;border-bottom:1px solid #eee;text-align:center;">
              ${Number(item.quantity || 0)}
            </td>
            <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">
              ₦${Number(item.subtotal || 0).toLocaleString("en-NG")}
            </td>
          </tr>
        `
      )
      .join("");

    const html = emailLayout({
      title: "Order Confirmed!",
      subtitle: `Hello ${escapeHtml(order.customerName)}, your payment was successful and your order has been confirmed.`,
      content: `
        <div style="margin-top:20px;">
          <h3 style="color:#0A2E63;">Order Details</h3>

          <p><strong>Order Reference:</strong> ${escapeHtml(order.paymentReference || order._id)}</p>
          <p><strong>Payment Status:</strong> Paid</p>
          <p><strong>Order Status:</strong> Processing</p>
          <p><strong>Payment Method:</strong> ${escapeHtml(order.paymentMethod)}</p>

          <table style="width:100%;border-collapse:collapse;margin-top:20px;">
            <thead>
              <tr>
                <th style="padding:10px;text-align:left;border-bottom:2px solid #ddd;">Item</th>
                <th style="padding:10px;text-align:center;border-bottom:2px solid #ddd;">Qty</th>
                <th style="padding:10px;text-align:right;border-bottom:2px solid #ddd;">Amount</th>
              </tr>
            </thead>
            <tbody>${items}</tbody>
          </table>

          <h3 style="text-align:right;color:#0A2E63;margin-top:20px;">
            Total: ₦${Number(order.totalAmount || 0).toLocaleString("en-NG")}
          </h3>

          <h3 style="color:#0A2E63;margin-top:25px;">Delivery Information</h3>
          <p><strong>Address:</strong> ${escapeHtml(order.deliveryAddress)}</p>
          <p><strong>City:</strong> ${escapeHtml(order.city)}</p>
          <p><strong>State:</strong> ${escapeHtml(order.state)}</p>
        </div>

        <p style="color:#555;line-height:1.7;margin-top:20px;">
          Thank you for shopping with Paint Domain. We have received your order and our team will process it for delivery.
        </p>
      `,
      buttonText: "Visit Paint Domain",
      buttonLink: process.env.FRONTEND_URL,
    });

    // Generate the Smart-Choice branded PDF invoice.
    const invoicePdf = await generateOrderInvoicePdf(order);

    // Send the order confirmation email with the PDF invoice attached.
    const result = await sendEmail({
      to: order.email,
      subject: "Your Order Has Been Confirmed - Paint Domain",
      html,
      attachments: [
        {
          filename: `Smart-Choice-Invoice-${String(order._id).slice(-6)}.pdf`,
          content: invoicePdf.toString("base64"),
        },
      ],
    });

    if (result?.error) {
      throw new Error(result.error.message || "Email delivery failed");
    }

    console.log(
      `Order confirmation email and PDF invoice sent to ${order.email}`
    );

    return result;
  } catch (error) {
    console.error(
      "Order confirmation email failed:",
      error.message
    );
    throw error;
  }
};
