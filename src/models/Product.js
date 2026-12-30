
// import mongoose from "mongoose";

// const questionSchema =
//   new mongoose.Schema(
//     {
//       question: {
//         type: String,
//         required: true,
//         trim: true,
//       },

//       answer: {
//         type: String,
//         required: true,
//         trim: true,
//       },
//     },
//     {
//       _id: false,
//     }
//   );

// const variantSchema =
//   new mongoose.Schema(
//     {
//       colourName: {
//         type: String,
//         required: true,
//         trim: true,
//       },

//       colourCode: {
//         type: String,
//         required: true,
//         trim: true,
//       },

//       image: {
//         url: {
//           type: String,
//           required: true,
//         },

//         publicId: {
//           type: String,
//           required: true,
//         },
//       },
//     },
//     {
//       _id: true,
//     }
//   );

// const productSchema =
//   new mongoose.Schema(
//     {
//       productName: {
//         type: String,
//         required: true,
//         trim: true,
//       },

//       productCategory: {
//         type: String,
//         required: true,
//       },

//       productDescription: {
//         type: String,
//         required: true,
//       },

//       /*
//       |--------------------------------------------------------------------------
//       | Bucket Images
//       |--------------------------------------------------------------------------
//       */

//       productImages: [
//         {
//           type: String,
//         },
//       ],

//       /*
//       |--------------------------------------------------------------------------
//       | Available Colour Variants
//       |--------------------------------------------------------------------------
//       */

//       variants: {
//         type: [variantSchema],
//         default: [],
//       },

//       price: {
//         type: Number,
//         required: true,
//       },

//       coverageInformation: {
//         type: String,
//       },

//       productFeatures: [
//         {
//           type: String,
//         },
//       ],

//       questions: {
//         type: [questionSchema],
//         default: [],
//       },

//       /*
//       |--------------------------------------------------------------------------
//       | Stock Availability
//       |--------------------------------------------------------------------------
//       */

//       stockAvailability: {
//         type: String,
//         enum: [
//           "available",
//           "out_of_stock",
//         ],
//         default: "available",
//       },

//       /*
//       |--------------------------------------------------------------------------
//       | Fulfilment Type
//       |--------------------------------------------------------------------------
//       */

//       fulfilmentType: {
//         type: String,
//         enum: [
//           "ready_stock",
//           "made_to_order",
//         ],
//         default: "ready_stock",
//       },

//       /*
//       |--------------------------------------------------------------------------
//       | Product Listing Status
//       |--------------------------------------------------------------------------
//       */

//       status: {
//         type: String,
//         enum: [
//           "active",
//           "inactive",
//         ],
//         default: "active",
//       },
//     },
//     {
//       timestamps: true,
//     }
//   );

// const Product =
//   mongoose.model(
//     "Product",
//     productSchema
//   );

// export default Product;




import mongoose from "mongoose";

const questionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const variantSchema = new mongoose.Schema(
  {
    colourName: { type: String, required: true, trim: true },
    colourCode: { type: String, required: true, trim: true },
    image: {
      url: { type: String, required: true },
      publicId: { type: String, required: true },
    },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    productName: { type: String, required: true, trim: true },

    // A product can belong to multiple categories.
    productCategory: {
      type: [
        {
          type: String,
          trim: true,
        },
      ],
      required: true,
      validate: {
        validator: (categories) =>
          Array.isArray(categories) && categories.length > 0,
        message: "Please select at least one product category.",
      },
    },

    productDescription: { type: String, required: true },
    productImages: [{ type: String }],
    variants: { type: [variantSchema], default: [] },
    price: { type: Number, required: true },

// Discount settings
discountEnabled: { type: Boolean, default: false },
discountPercentage: {
  type: Number,
  default: 0,
  min: 0,
  max: 100,
},

// Minimum Order Quantity settings
moqEnabled: {
  type: Boolean,
  default: false,
},
minimumOrderQuantity: {
  type: Number,
  default: 1,
  min: 1,
},
    coverageInformation: { type: String },
    productFeatures: [{ type: String }],
    questions: { type: [questionSchema], default: [] },

    stockAvailability: {
      type: String,
      enum: ["available", "out_of_stock"],
      default: "available",
    },

    fulfilmentType: {
      type: String,
      enum: ["ready_stock", "made_to_order"],
      default: "ready_stock",
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

productSchema.virtual("discountedPrice").get(function () {
  if (
    !this.discountEnabled ||
    !this.discountPercentage ||
    this.discountPercentage <= 0
  ) {
    return null;
  }

  const discounted =
    Number(this.price) *
    (1 - Number(this.discountPercentage) / 100);

  return Number(discounted.toFixed(2));
});

const Product = mongoose.model("Product", productSchema);

export default Product;
