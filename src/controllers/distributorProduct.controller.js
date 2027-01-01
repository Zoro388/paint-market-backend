import DistributorProduct from "../models/DistributorProduct.js";
import asyncHandler from "../utils/asyncHandler.js";
import cloudinary from "../config/cloudinary.js";

const uploadDistributorImage = async (file) => {
  const result = await cloudinary.uploader.upload(
    `data:${file.mimetype};base64,${file.buffer.toString("base64")}`,
    {
      folder: "paint-market/distributor-products",
      resource_type: "image",
    }
  );

  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
};

const validStockStatuses = ["available", "out_of_stock"];

const validateProductFields = (body) => {
  const wholesalePrice = Number(body.wholesalePrice);
  const minimumOrderQuantity = Number(
    body.minimumOrderQuantity ?? 1
  );

  if (!Number.isFinite(wholesalePrice) || wholesalePrice < 0) {
    return {
      error: "Wholesale price must be a valid amount.",
    };
  }

  if (
    !Number.isInteger(minimumOrderQuantity) ||
    minimumOrderQuantity < 1
  ) {
    return {
      error: "Minimum order quantity must be a positive whole number.",
    };
  }

  const stockAvailability =
    body.stockAvailability || "available";

  if (!validStockStatuses.includes(stockAvailability)) {
    return {
      error: "Invalid stock availability.",
    };
  }

  return {
    wholesalePrice,
    minimumOrderQuantity,
    stockAvailability,
  };
};

export const adminGetDistributorProducts = asyncHandler(
  async (req, res) => {
    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );

    const search = String(req.query.search || "").trim();
    const category = String(req.query.category || "").trim();

    const filter = {};

    if (search) {
      filter.productName = {
        $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
    }

    if (category) {
      filter.productCategory = category;
    }

    if (req.query.status === "active") {
      filter.isActive = true;
    } else if (req.query.status === "inactive") {
      filter.isActive = false;
    }

    if (validStockStatuses.includes(req.query.stockAvailability)) {
      filter.stockAvailability = req.query.stockAvailability;
    }

    const [products, total] = await Promise.all([
      DistributorProduct.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      DistributorProduct.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  }
);

export const adminCreateDistributorProduct = asyncHandler(
  async (req, res) => {
    const {
      productName,
      productCategory,
      description = "",
    } = req.body;

    if (!String(productName || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Product name is required.",
      });
    }

    if (!String(productCategory || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Product category is required.",
      });
    }

    const validated = validateProductFields(req.body);

    if (validated.error) {
      return res.status(400).json({
        success: false,
        message: validated.error,
      });
    }

    const files = (req.files || []).filter(
      (file) => file.fieldname === "productImages"
    );

    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please upload at least one product image.",
      });
    }

    if (files.length > 5) {
      return res.status(400).json({
        success: false,
        message: "A maximum of five product images is allowed.",
      });
    }

    const uploadedImages = [];

    try {
      for (const file of files) {
        uploadedImages.push(
          await uploadDistributorImage(file)
        );
      }

      const product = await DistributorProduct.create({
        productName: String(productName).trim(),
        productCategory: String(productCategory).trim(),
        description: String(description).trim(),
        wholesalePrice: validated.wholesalePrice,
        minimumOrderQuantity: validated.minimumOrderQuantity,
        stockAvailability: validated.stockAvailability,
        productImages: uploadedImages,
      });

      return res.status(201).json({
        success: true,
        message: "Distributor product created successfully.",
        product,
      });
    } catch (error) {
      await Promise.allSettled(
        uploadedImages.map((image) =>
          cloudinary.uploader.destroy(image.publicId)
        )
      );

      throw error;
    }
  }
);

export const adminUpdateDistributorProduct = asyncHandler(
  async (req, res) => {
    const product = await DistributorProduct.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Distributor product not found.",
      });
    }

    const {
      productName,
      productCategory,
      description,
      wholesalePrice,
      minimumOrderQuantity,
      stockAvailability,
    } = req.body;

    if (productName !== undefined) {
      if (!String(productName).trim()) {
        return res.status(400).json({
          success: false,
          message: "Product name cannot be empty.",
        });
      }

      product.productName = String(productName).trim();
    }

    if (productCategory !== undefined) {
      if (!String(productCategory).trim()) {
        return res.status(400).json({
          success: false,
          message: "Product category cannot be empty.",
        });
      }

      product.productCategory = String(productCategory).trim();
    }

    if (description !== undefined) {
      product.description = String(description).trim();
    }

    if (
      wholesalePrice !== undefined ||
      minimumOrderQuantity !== undefined ||
      stockAvailability !== undefined
    ) {
      const validated = validateProductFields({
        wholesalePrice:
          wholesalePrice !== undefined
            ? wholesalePrice
            : product.wholesalePrice,

        minimumOrderQuantity:
          minimumOrderQuantity !== undefined
            ? minimumOrderQuantity
            : product.minimumOrderQuantity,

        stockAvailability:
          stockAvailability !== undefined
            ? stockAvailability
            : product.stockAvailability,
      });

      if (validated.error) {
        return res.status(400).json({
          success: false,
          message: validated.error,
        });
      }

      product.wholesalePrice = validated.wholesalePrice;
      product.minimumOrderQuantity =
        validated.minimumOrderQuantity;
      product.stockAvailability = validated.stockAvailability;
    }

    const files = (req.files || []).filter(
      (file) => file.fieldname === "productImages"
    );

    if (files.length > 5) {
      return res.status(400).json({
        success: false,
        message: "A maximum of five new images is allowed per update.",
      });
    }

    const uploadedImages = [];

    try {
      for (const file of files) {
        uploadedImages.push(
          await uploadDistributorImage(file)
        );
      }

      if (uploadedImages.length > 0) {
        product.productImages.push(...uploadedImages);
      }

      await product.save();

      return res.status(200).json({
        success: true,
        message: "Distributor product updated successfully.",
        product,
      });
    } catch (error) {
      await Promise.allSettled(
        uploadedImages.map((image) =>
          cloudinary.uploader.destroy(image.publicId)
        )
      );

      throw error;
    }
  }
);

export const adminUpdateDistributorProductStatus = asyncHandler(
  async (req, res) => {
    const { active } = req.body;

    if (typeof active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "The active field must be true or false.",
      });
    }

    const product = await DistributorProduct.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          isActive: active,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Distributor product not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: active
        ? "Distributor product published."
        : "Distributor product unpublished.",
      product,
    });
  }
);

export const adminDeleteDistributorProduct = asyncHandler(
  async (req, res) => {
    const product = await DistributorProduct.findByIdAndDelete(
      req.params.id
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Distributor product not found.",
      });
    }

    await Promise.allSettled(
      (product.productImages || [])
        .filter((image) => image.publicId)
        .map((image) =>
          cloudinary.uploader.destroy(image.publicId)
        )
    );

    return res.status(200).json({
      success: true,
      message: "Distributor product deleted successfully.",
    });
  }
);
