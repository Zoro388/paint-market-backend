import mongoose from "mongoose";

const distributorCartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DistributorProduct",
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { timestamps: true }
);

const distributorCartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    items: {
      type: [distributorCartItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

const DistributorCart = mongoose.model(
  "DistributorCart",
  distributorCartSchema
);

export default DistributorCart;
