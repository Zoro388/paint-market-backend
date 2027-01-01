import DistributorCart from "../models/DistributorCart.js";
import DistributorProduct from "../models/DistributorProduct.js";
import asyncHandler from "../utils/asyncHandler.js";

const populatedCart = (cartId) =>
  DistributorCart.findById(cartId).populate({
    path: "items.product",
    select:
      "productName productCategory description wholesalePrice productImages stockAvailability minimumOrderQuantity isActive",
  });

// GET DISTRIBUTOR CART
export const distributorGetCart = asyncHandler(async (req, res) => {
  const cart = await DistributorCart.findOne({
    user: req.user._id,
  }).populate({
    path: "items.product",
    select:
      "productName productCategory description wholesalePrice productImages stockAvailability minimumOrderQuantity isActive",
  });

  const items = (cart?.items || [])
    .filter((item) => item.product)
    .map((item) => {
      const product = item.product;

      return {
        _id: item._id,
        product,
        quantity: item.quantity,
        unitPrice: product.wholesalePrice,
        subtotal: product.wholesalePrice * item.quantity,
        minimumOrderQuantity: product.minimumOrderQuantity,
      };
    });

  const subtotal = items.reduce(
    (total, item) => total + item.subtotal,
    0
  );

  return res.status(200).json({
    success: true,
    cart: {
      _id: cart?._id || null,
      items,
      itemCount: items.reduce(
        (total, item) => total + item.quantity,
        0
      ),
      subtotal,
    },
  });
});

// ADD PRODUCT TO DISTRIBUTOR CART
export const distributorAddToCart = asyncHandler(
  async (req, res) => {
    const productId = String(req.body.productId || "").trim();
    const quantity = Number(req.body.quantity);

    if (!mongooseIsValidId(productId)) {
      return res.status(400).json({
        success: false,
        message: "A valid distributor product ID is required.",
      });
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a positive whole number.",
      });
    }

    const product = await DistributorProduct.findOne({
      _id: productId,
      isActive: true,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Distributor product not found or unavailable.",
      });
    }

    if (product.stockAvailability !== "available") {
      return res.status(400).json({
        success: false,
        message: "This product is currently out of stock.",
      });
    }

    let cart = await DistributorCart.findOne({
      user: req.user._id,
    });

    if (!cart) {
      cart = await DistributorCart.create({
        user: req.user._id,
        items: [],
      });
    }

    const existingItem = cart.items.find(
      (item) => item.product.toString() === productId
    );

    const finalQuantity = existingItem
      ? existingItem.quantity + quantity
      : quantity;

    if (finalQuantity < product.minimumOrderQuantity) {
      return res.status(400).json({
        success: false,
        message: `Minimum order quantity for this product is ${product.minimumOrderQuantity}.`,
        minimumOrderQuantity: product.minimumOrderQuantity,
      });
    }

    if (existingItem) {
      existingItem.quantity = finalQuantity;
    } else {
      cart.items.push({
        product: product._id,
        quantity,
      });
    }

    await cart.save();

    const result = await populatedCart(cart._id);

    return res.status(200).json({
      success: true,
      message: "Product added to distributor cart.",
      cart: result,
    });
  }
);

// UPDATE DISTRIBUTOR CART QUANTITY
export const distributorUpdateCartItem = asyncHandler(
  async (req, res) => {
    const productId = String(req.params.productId || "").trim();
    const quantity = Number(req.body.quantity);

    if (!mongooseIsValidId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a positive whole number.",
      });
    }

    const cart = await DistributorCart.findOne({
      user: req.user._id,
    });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Distributor cart not found.",
      });
    }

    const item = cart.items.find(
      (entry) => entry.product.toString() === productId
    );

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Product not found in your cart.",
      });
    }

    const product = await DistributorProduct.findOne({
      _id: productId,
      isActive: true,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "This product is no longer available.",
      });
    }

    if (product.stockAvailability !== "available") {
      return res.status(400).json({
        success: false,
        message: "This product is currently out of stock.",
      });
    }

    if (quantity < product.minimumOrderQuantity) {
      return res.status(400).json({
        success: false,
        message: `Minimum order quantity is ${product.minimumOrderQuantity}.`,
        minimumOrderQuantity: product.minimumOrderQuantity,
      });
    }

    item.quantity = quantity;
    await cart.save();

    const result = await populatedCart(cart._id);

    return res.status(200).json({
      success: true,
      message: "Cart quantity updated.",
      cart: result,
    });
  }
);

// REMOVE PRODUCT FROM DISTRIBUTOR CART
export const distributorRemoveCartItem = asyncHandler(
  async (req, res) => {
    const productId = String(req.params.productId || "").trim();

    if (!mongooseIsValidId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    const cart = await DistributorCart.findOne({
      user: req.user._id,
    });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Distributor cart not found.",
      });
    }

    const originalLength = cart.items.length;

    cart.items = cart.items.filter(
      (item) => item.product.toString() !== productId
    );

    if (cart.items.length === originalLength) {
      return res.status(404).json({
        success: false,
        message: "Product not found in your cart.",
      });
    }

    await cart.save();

    return res.status(200).json({
      success: true,
      message: "Product removed from distributor cart.",
      cart: await populatedCart(cart._id),
    });
  }
);

// CLEAR DISTRIBUTOR CART
export const distributorClearCart = asyncHandler(
  async (req, res) => {
    const cart = await DistributorCart.findOne({
      user: req.user._id,
    });

    if (cart) {
      cart.items = [];
      await cart.save();
    }

    return res.status(200).json({
      success: true,
      message: "Distributor cart cleared.",
    });
  }
);

function mongooseIsValidId(id) {
  return /^[a-f\d]{24}$/i.test(id);
}
