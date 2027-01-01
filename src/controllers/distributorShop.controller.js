import DistributorProduct from "../models/DistributorProduct.js";
import asyncHandler from "../utils/asyncHandler.js";

export const distributorGetShopProducts = asyncHandler(
  async (req, res) => {
    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );

    const search = String(req.query.search || "").trim();
    const category = String(req.query.category || "").trim();

    const filter = {
      isActive: true,
    };

    if (search) {
      const safeSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.productName = {
        $regex: safeSearch,
        $options: "i",
      };
    }

    if (category) {
      filter.productCategory = category;
    }

    const [products, total, categories] = await Promise.all([
      DistributorProduct.find(filter)
        .select(
          "productName productCategory description wholesalePrice productImages stockAvailability minimumOrderQuantity createdAt"
        )
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      DistributorProduct.countDocuments(filter),

      DistributorProduct.distinct("productCategory", {
        isActive: true,
      }),
    ]);

    return res.status(200).json({
      success: true,
      products,
      categories: categories.sort((a, b) =>
        String(a).localeCompare(String(b))
      ),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  }
);

export const distributorGetShopProduct = asyncHandler(
  async (req, res) => {
    const product = await DistributorProduct.findOne({
      _id: req.params.id,
      isActive: true,
    }).select(
      "productName productCategory description wholesalePrice productImages stockAvailability minimumOrderQuantity createdAt"
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Distributor product not found.",
      });
    }

    return res.status(200).json({
      success: true,
      product,
    });
  }
);
