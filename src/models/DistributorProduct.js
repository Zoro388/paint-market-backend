import mongoose from "mongoose";

const distributorProductSchema = new mongoose.Schema(
  {
    productName: {
      type: String,
      required: true,
      trim: true,
    },

    productCategory: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    wholesalePrice: {
      type: Number,
      required: true,
      min: 0,
    },

    productImages: {
      type: [
        {
          url: {
            type: String,
            required: true,
          },
          publicId: {
            type: String,
            default: "",
          },
        },
      ],
      default: [],
    },

    stockAvailability: {
      type: String,
      enum: ["available", "out_of_stock"],
      default: "available",
      index: true,
    },

    minimumOrderQuantity: {
      type: Number,
      default: 1,
      min: 1,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

distributorProductSchema.index({
  productName: "text",
  productCategory: "text",
});

const DistributorProduct = mongoose.model(
  "DistributorProduct",
  distributorProductSchema
);

export default DistributorProduct;
