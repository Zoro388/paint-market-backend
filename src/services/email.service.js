// import dotenv from "dotenv";
// dotenv.config();

// import { Resend } from "resend";

// const resend = new Resend(
//   process.env.RESEND_API_KEY
// );

// export const sendEmail = async ({
//   to,
//   subject,
//   html,
// }) => {
//   return await resend.emails.send({
//     from: process.env.EMAIL_FROM,
//     to,
//     subject,
//     html,
//   });
// };



import dotenv from "dotenv";
dotenv.config();

import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export const sendEmail = async ({
  to,
  subject,
  html,
  attachments = [],
}) => {
  return await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    html,
    ...(attachments.length ? { attachments } : {}),
  });
};
