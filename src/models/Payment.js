// import mongoose from "mongoose";

// const paymentSchema = new mongoose.Schema(
//   {
//     /*
//     |--------------------------------------------------------------------------
//     | USER
//     |--------------------------------------------------------------------------
//     */

//     user: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "User",
//       required: false,
//       index: true,
//     },

//     /*
//     |--------------------------------------------------------------------------
//     | ORDER
//     |--------------------------------------------------------------------------
//     */

//     order: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Order",
//       required: true,
//       index: true,
//     },

//     /*
//     |--------------------------------------------------------------------------
//     | FLUTTERWAVE REFERENCE
//     |--------------------------------------------------------------------------
//     */

//     reference: {
//       type: String,
//       required: true,
//       unique: true,
//       index: true,
//     },

//     /*
//     |--------------------------------------------------------------------------
//     | FLUTTERWAVE TRANSACTION ID
//     |--------------------------------------------------------------------------
//     */

//     transactionId: {
//       type: String,
//       default: "",
//     },

//     /*
//     |--------------------------------------------------------------------------
//     | PAYMENT AMOUNT
//     |--------------------------------------------------------------------------
//     */

//     amount: {
//       type: Number,
//       required: true,
//       min: 0,
//     },

//     /*
//     |--------------------------------------------------------------------------
//     | CUSTOMER EMAIL
//     |--------------------------------------------------------------------------
//     */

//     email: {
//       type: String,
//       required: true,
//       trim: true,
//       lowercase: true,
//     },

//     /*
//     |--------------------------------------------------------------------------
//     | PAYMENT STATUS
//     |--------------------------------------------------------------------------
//     */

//     status: {
//       type: String,
//       enum: [
//         "pending",
//         "success",
//         "failed",
//       ],
//       default: "pending",
//       index: true,
//     },

//     /*
//     |--------------------------------------------------------------------------
//     | PAYMENT METHOD
//     |--------------------------------------------------------------------------
//     */

//     paymentMethod: {
//       type: String,
//       default: "flutterwave",
//     },

//     /*
//     |--------------------------------------------------------------------------
//     | PAYMENT DATE
//     |--------------------------------------------------------------------------
//     */

//     paidAt: {
//       type: Date,
//       default: null,
//     },
//   },
//   {
//     timestamps: true,
//   }
// );

// const Payment = mongoose.model(
//   "Payment",
//   paymentSchema
// );

// export default Payment;



import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
      index: true,
    },

    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },

    reference: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    transactionId: {
      type: String,
      default: "",
    },

    // Amount actually charged through the external provider.
    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    // Full order total before wallet contribution.
    totalOrderAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Amount reserved from the customer's wallet.
    walletAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    status: {
      type: String,
      enum: ["pending", "success", "failed"],
      default: "pending",
      index: true,
    },

    paymentMethod: {
      type: String,
      default: "flutterwave",
    },

    paidAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
