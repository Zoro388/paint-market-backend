import crypto from "crypto";
import User from "../models/User.js";
import asyncHandler from "../utils/asyncHandler.js";

const generateTemporaryPassword = () =>
  crypto.randomBytes(12).toString("base64url");

const distributorDetails = (user) => ({
  id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phoneNumber: user.phoneNumber,
  role: user.role,
  isDistributorActive: user.isDistributorActive,
  mustChangePassword: user.mustChangePassword,
  createdAt: user.createdAt,
});

export const getDistributors = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const requestedLimit = Number.parseInt(req.query.limit, 10) || 20;
  const limit = Math.min(Math.max(requestedLimit, 1), 100);
  const skip = (page - 1) * limit;

  const filter = { role: "distributor" };

  if (req.query.status === "active") {
    filter.isDistributorActive = true;
  } else if (req.query.status === "suspended") {
    filter.isDistributorActive = false;
  }

  const [distributors, total] = await Promise.all([
    User.find(filter)
      .select(
        "firstName lastName email phoneNumber role isDistributorActive mustChangePassword createdAt"
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    User.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    distributors,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

export const createDistributor = asyncHandler(async (req, res) => {
  const {
    firstName,
    lastName,
    email,
    phoneNumber,
  } = req.body;

  if (!firstName || !lastName || !email || !phoneNumber) {
    return res.status(400).json({
      success: false,
      message: "First name, last name, email and phone number are required.",
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();

  const existingUser = await User.findOne({
    email: normalizedEmail,
  }).select("_id");

  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: "An account with this email already exists.",
    });
  }

  const temporaryPassword = generateTemporaryPassword();

  const distributor = await User.create({
    firstName: String(firstName).trim(),
    lastName: String(lastName).trim(),
    email: normalizedEmail,
    phoneNumber: String(phoneNumber).trim(),
    password: temporaryPassword,
    role: "distributor",
    mustChangePassword: true,
    isDistributorActive: true,
  });

  return res.status(201).json({
    success: true,
    message: "Distributor account created successfully.",
    distributor: distributorDetails(distributor),
    temporaryPassword,
  });
});

export const updateDistributor = asyncHandler(async (req, res) => {
  const distributor = await User.findOne({
    _id: req.params.id,
    role: "distributor",
  });

  if (!distributor) {
    return res.status(404).json({
      success: false,
      message: "Distributor not found.",
    });
  }

  const allowedFields = [
    "firstName",
    "lastName",
    "phoneNumber",
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      const value = String(req.body[field]).trim();

      if (!value) {
        return res.status(400).json({
          success: false,
          message: `${field} cannot be empty.`,
        });
      }

      distributor[field] = value;
    }
  }

  await distributor.save();

  return res.status(200).json({
    success: true,
    message: "Distributor updated successfully.",
    distributor: distributorDetails(distributor),
  });
});

export const updateDistributorStatus = asyncHandler(async (req, res) => {
  const { active } = req.body;

  if (typeof active !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "The active field must be true or false.",
    });
  }

  const distributor = await User.findOneAndUpdate(
    {
      _id: req.params.id,
      role: "distributor",
    },
    {
      $set: {
        isDistributorActive: active,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!distributor) {
    return res.status(404).json({
      success: false,
      message: "Distributor not found.",
    });
  }

  return res.status(200).json({
    success: true,
    message: active
      ? "Distributor account activated."
      : "Distributor account suspended.",
    distributor: distributorDetails(distributor),
  });
});

export const resetDistributorPassword = asyncHandler(async (req, res) => {
  const distributor = await User.findOne({
    _id: req.params.id,
    role: "distributor",
  }).select("+password");

  if (!distributor) {
    return res.status(404).json({
      success: false,
      message: "Distributor not found.",
    });
  }

  const temporaryPassword = generateTemporaryPassword();

  distributor.password = temporaryPassword;
  distributor.mustChangePassword = true;

  await distributor.save();

  return res.status(200).json({
    success: true,
    message: "Distributor password reset successfully.",
    distributor: distributorDetails(distributor),
    temporaryPassword,
  });
});