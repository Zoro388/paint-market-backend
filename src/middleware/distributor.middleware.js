const distributorOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  if (req.user.role !== "distributor") {
    return res.status(403).json({
      success: false,
      message: "Distributor access only.",
    });
  }

  if (req.user.isDistributorActive === false) {
    return res.status(403).json({
      success: false,
      message: "Your distributor account is suspended.",
    });
  }

  if (req.user.mustChangePassword) {
    return res.status(403).json({
      success: false,
      code: "DISTRIBUTOR_PASSWORD_CHANGE_REQUIRED",
      message: "You must change your temporary password before continuing.",
    });
  }

  next();
};

export default distributorOnly;