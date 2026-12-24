// import mongoose from "mongoose";

// const orderItemSchema = new mongoose.Schema(
//   {
//     itemType: {
//       type: String,
//       enum: ["product", "tool"],
//       default: "product",
//     },
//     product: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Product",
//       default: null,
//     },
//     tool: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Tool",
//       default: null,
//     },
//     productName: {
//       type: String,
//       required: true,
//     },
//     selectedColour: {
//       type: String,
//       default: "Default",
//     },
//     quantity: {
//       type: Number,
//       required: true,
//       min: 1,
//     },
//     unitPrice: {
//       type: Number,
//       required: true,
//       min: 0,
//     },
//     subtotal: {
//       type: Number,
//       required: true,
//       min: 0,
//     },
//   },
//   { _id: false }
// );

// const orderSchema = new mongoose.Schema(
//   {
//     user: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "User",
//       required: true,
//     },
//     customerName: {
//       type: String,
//       required: true,
//     },
//     email: {
//       type: String,
//       required: true,
//     },
//     phoneNumber: {
//       type: String,
//       required: true,
//     },
//     deliveryAddress: {
//       type: String,
//       required: true,
//     },
//     state: {
//       type: String,
//       required: true,
//     },
//     city: {
//       type: String,
//       required: true,
//     },
//     orderedProducts: {
//       type: [orderItemSchema],
//       required: true,
//       validate: {
//         validator: (items) => items.length > 0,
//         message: "An order must contain at least one item",
//       },
//     },
//     totalAmount: {
//       type: Number,
//       required: true,
//       min: 0,
//     },

//     referral: {
//       referralCode: {
//         type: String,
//         default: "",
//         uppercase: true,
//         trim: true,
//       },
//       referredBy: {
//         type: mongoose.Schema.Types.ObjectId,
//         ref: "User",
//         default: null,
//       },
//       referrerRole: {
//         type: String,
//         enum: ["customer", "painter", null],
//         default: null,
//       },
//       percentage: {
//         type: Number,
//         default: 0,
//         min: 0,
//         max: 100,
//       },
//       bonusAmount: {
//         type: Number,
//         default: 0,
//         min: 0,
//       },
//       bonusStatus: {
//         type: String,
//         enum: [
//           "not_applicable",
//           "pending",
//           "credited",
//           "reversed",
//         ],
//         default: "not_applicable",
//       },
//       creditedAt: {
//         type: Date,
//         default: null,
//       },
//     },

//     walletPayment: {
//       amount: {
//         type: Number,
//         default: 0,
//         min: 0,
//       },
//       status: {
//         type: String,
//         enum: [
//           "not_used",
//           "reserved",
//           "deducted",
//           "released",
//           "reversed",
//         ],
//         default: "not_used",
//       },
//       reservedAt: {
//         type: Date,
//         default: null,
//       },
//       expiresAt: {
//         type: Date,
//         default: null,
//       },
//       deductedAt: {
//         type: Date,
//         default: null,
//       },
//       releasedAt: {
//         type: Date,
//         default: null,
//       },
//     },

//     externalPaymentAmount: {
//       type: Number,
//       default: 0,
//       min: 0,
//     },

//     paymentMethod: {
//       type: String,
//       enum: [
//         "flutterwave",
//         "nomba",
//         "bank-transfer",
//         "wallet",
//       ],
//       required: true,
//     },

//     paymentStatus: {
//       type: String,
//       enum: ["pending", "paid", "failed"],
//       default: "pending",
//     },

//     paymentReference: {
//       type: String,
//       default: "",
//       trim: true,
//     },

//     orderStatus: {
//       type: String,
//       enum: [
//         "pending",
//         "processing",
//         "shipped",
//         "delivered",
//         "cancelled",
//       ],
//       default: "pending",
//     },

//     notes: {
//       type: String,
//       default: "",
//     },
//   },
//   {
//     timestamps: true,
//   }
// );

// const Order = mongoose.model("Order", orderSchema);

// export default Order;



import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    itemType: {
      type: String,
      enum: ["product", "tool"],
      default: "product",
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    tool: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tool",
      default: null,
    },
    productName: {
      type: String,
      required: true,
    },
    selectedColour: {
      type: String,
      default: "Default",
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    customerName: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
    },

    phoneNumber: {
      type: String,
      required: true,
    },

    // How the customer wants to receive the order.
    fulfilmentMethod: {
      type: String,
      enum: ["pickup", "weighbill"],
      default: "weighbill",
      required: true,
    },

    // These are optional for customer pickup.
    deliveryAddress: {
      type: String,
      default: "",
    },

    state: {
      type: String,
      default: "",
    },

    city: {
      type: String,
      default: "",
    },

    orderedProducts: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items) => items.length > 0,
        message: "An order must contain at least one item",
      },
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    referral: {
      referralCode: {
        type: String,
        default: "",
        uppercase: true,
        trim: true,
      },
      referredBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
      referrerRole: {
        type: String,
        enum: ["customer", "painter", null],
        default: null,
      },
      percentage: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },
      bonusAmount: {
        type: Number,
        default: 0,
        min: 0,
      },
      bonusStatus: {
        type: String,
        enum: [
          "not_applicable",
          "pending",
          "credited",
          "reversed",
        ],
        default: "not_applicable",
      },
      creditedAt: {
        type: Date,
        default: null,
      },
    },

    walletPayment: {
      amount: {
        type: Number,
        default: 0,
        min: 0,
      },
      status: {
        type: String,
        enum: [
          "not_used",
          "reserved",
          "deducted",
          "released",
          "reversed",
        ],
        default: "not_used",
      },
      reservedAt: {
        type: Date,
        default: null,
      },
      expiresAt: {
        type: Date,
        default: null,
      },
      deductedAt: {
        type: Date,
        default: null,
      },
      releasedAt: {
        type: Date,
        default: null,
      },
    },

    externalPaymentAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    paymentMethod: {
      type: String,
      enum: [
        "flutterwave",
        "nomba",
        "bank-transfer",
        "wallet",
      ],
      required: true,
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
    },

    paymentReference: {
      type: String,
      default: "",
      trim: true,
    },

    orderStatus: {
      type: String,
      enum: [
        "pending",
        "processing",
        "ready_for_pickup",
        "shipped",
        "delivered",
        "cancelled",
      ],
      default: "pending",
    },

    notes: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

const Order = mongoose.model("Order", orderSchema);

export default Order;
