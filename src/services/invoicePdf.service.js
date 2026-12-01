
import PDFDocument from "pdfkit";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOGO_PATH = path.join(
  __dirname,
  "../assets/smart-choice-logo.png"
);

const ORANGE = "#F58220";
const LIGHT_ORANGE = "#FCE1BF";
const BLACK = "#000000";
const GREY = "#777777";

const money = (amount) =>
  `NGN ${Number(amount || 0).toLocaleString("en-NG")}`;

const invoiceNumber = (order) => {
  const date = new Date(order.createdAt || Date.now());
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const suffix = String(order._id).slice(-3).toUpperCase();

  return `SCI/${day}/${month}/${suffix}`;
};

export const generateOrderInvoicePdf = async (order) => {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 35, bottom: 35, left: 36, right: 36 },
    bufferPages: true,
  });

  const chunks = [];

  const pdfBuffer = new Promise((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const pageWidth = 523;
  const startX = 36;

  const items = order.orderedProducts || [];

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.subtotal || 0),
    0
  );

  const logistics = Math.max(
    0,
    Number(order.totalAmount || 0) - subtotal
  );

  const date = new Date(order.createdAt || Date.now());

  const formattedDate = date.toLocaleDateString("en-NG", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const drawLine = (y) => {
    doc.moveTo(startX, y)
      .lineTo(startX + pageWidth, y)
      .strokeColor(ORANGE)
      .lineWidth(1)
      .stroke();
  };

  // HEADER
  doc.image(LOGO_PATH, 45, 28, {
    fit: [265, 115],
  });

  doc.moveTo(350, 30)
    .lineTo(350, 130)
    .strokeColor(ORANGE)
    .lineWidth(2)
    .stroke();

  doc.fillColor(ORANGE)
    .font("Helvetica-Bold")
    .fontSize(35)
    .text("INVOICE", 370, 35);

  doc.roundedRect(370, 88, 190, 38, 5)
    .fill(ORANGE);

  doc.fillColor(BLACK)
    .fontSize(10)
    .text(
      `Invoice No: ${invoiceNumber(order)}`,
      378,
      101,
      { width: 175 }
    );

  drawLine(150);

  // LOCATION AND DATE
  doc.fillColor(ORANGE)
    .font("Helvetica-Bold")
    .fontSize(12)
    .text("LOCATION:", 55, 166);

  doc.fillColor(BLACK)
    .font("Helvetica")
    .fontSize(13)
    .text(
      order.state || order.city || "Nigeria",
      55,
      183
    );

  doc.fillColor(ORANGE)
    .font("Helvetica-Bold")
    .text("DATE:", 365, 166);

  doc.fillColor(BLACK)
    .font("Helvetica")
    .text(formattedDate, 365, 183);

  // TABLE
  let y = 220;

  const columns = [
    { title: "S/N", width: 38 },
    { title: "DESCRIPTION OF WORKS / ITEMS", width: 210 },
    { title: "QUANTITY", width: 75 },
    { title: "UNIT PRICE (NGN)", width: 95 },
    { title: "AMOUNT (NGN)", width: 105 },
  ];

  const drawTableHeader = () => {
    let x = startX;

    columns.forEach((column) => {
      doc.rect(x, y, column.width, 42)
        .fillAndStroke(BLACK, "#FFFFFF");

      doc.fillColor("#FFFFFF")
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(
          column.title,
          x + 3,
          y + 12,
          {
            width: column.width - 6,
            align: "center",
          }
        );

      x += column.width;
    });

    y += 42;
  };

  const drawRow = (values, height = 34, bold = false) => {
    let x = startX;

    columns.forEach((column, index) => {
      doc.rect(x, y, column.width, height)
        .lineWidth(0.6)
        .strokeColor("#999999")
        .stroke();

      doc.fillColor(BLACK)
        .font(bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(9)
        .text(
          String(values[index] ?? ""),
          x + 4,
          y + 9,
          {
            width: column.width - 8,
            align: index === 1 ? "left" : "center",
          }
        );

      x += column.width;
    });

    y += height;
  };

  drawTableHeader();

  items.forEach((item, index) => {
    const quantity = Number(item.quantity || 0);
    const amount = Number(item.subtotal || 0);
    const unitPrice =
      quantity > 0 ? amount / quantity : 0;

    const unit = item.itemType === "tool" ? "Units" : "Buckets";

    drawRow([
      index + 1,
      item.productName,
      `${quantity} ${unit}`,
      Number(unitPrice).toLocaleString("en-NG"),
      Number(amount).toLocaleString("en-NG"),
    ], 38);
  });

  // OTHER COSTS
  doc.rect(startX, y, pageWidth, 34)
    .fill(LIGHT_ORANGE);

  doc.fillColor(BLACK)
    .font("Helvetica-Bold")
    .fontSize(12)
    .text("OTHER COSTS", startX + 10, y + 10);

  y += 34;

  drawRow([
    items.length + 1,
    "Logistics to Location",
    "1",
    logistics.toLocaleString("en-NG"),
    logistics.toLocaleString("en-NG"),
  ], 34);

  // TOTAL
  doc.rect(startX, y, 375, 40)
    .strokeColor("#999999")
    .stroke();

  doc.rect(startX + 375, y, 148, 40)
    .fill(LIGHT_ORANGE);

  doc.fillColor(BLACK)
    .font("Helvetica-Bold")
    .fontSize(12)
    .text(
      "TOTAL INVOICE AMOUNT",
      startX + 210,
      y + 13,
      { width: 160, align: "right" }
    );

  doc.fontSize(14)
    .text(
      money(order.totalAmount),
      startX + 382,
      y + 13,
      { width: 138, align: "center" }
    );

  y += 65;

  // NOTES
  doc.fillColor(ORANGE)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text("PLEASE NOTE:", startX + 45, y);

  doc.roundedRect(startX + 45, y + 20, 478, 35, 5)
    .fill(LIGHT_ORANGE);

  doc.fillColor(BLACK)
    .font("Helvetica-BoldOblique")
    .fontSize(10)
    .text(
      "The above price does not include logistics to your location.",
      startX + 53,
      y + 32,
      { width: 460 }
    );

  y += 78;

  doc.fillColor(ORANGE)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text("NOTE:", startX + 45, y);

  doc.fillColor(BLACK)
    .font("Helvetica-Oblique")
    .fontSize(10)
    .text(
      "This invoice is valid for 15 days from the date of issue.",
      startX + 45,
      y + 19,
      { width: 470 }
    );

  y += 70;

  drawLine(y);

  // FOOTER
  y += 20;

  doc.fillColor(BLACK)
    .font("Helvetica")
    .fontSize(10)
    .text(
      "Thank you for the opportunity to serve you.\nWe look forward to working with you.",
      startX,
      y,
      { width: 260 }
    );

  doc.moveTo(290, y)
    .lineTo(290, y + 90)
    .strokeColor(ORANGE)
    .lineWidth(2)
    .stroke();

  doc.font("Helvetica-Bold")
    .fontSize(10)
    .text("08084999530", 310, y + 5);

  doc.font("Helvetica")
    .text("schoicecustomers@gmail.com", 310, y + 30);

  doc.text(
    "F01 Building Materials Market,\nKubwa, Abuja.",
    310,
    y + 55
  );

  doc.moveTo(startX, y + 80)
    .lineTo(startX + 210, y + 80)
    .strokeColor(BLACK)
    .stroke();

  doc.font("Helvetica-Bold")
    .text("Authorized Signature", startX, y + 85);

  doc.font("Helvetica")
    .text("Smart-Choice Interior Builders", startX, y + 99);

  // BOTTOM BANNER
  doc.rect(0, 805, 595, 37).fill(BLACK);

  doc.fillColor(ORANGE)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text(
      "BUILDING SPACES. CREATING VALUE.",
      0,
      817,
      { width: 595, align: "center" }
    );

  doc.end();

  return pdfBuffer;
};
