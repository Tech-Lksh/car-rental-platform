import * as vendorEarningsService from "./vendorEarnings.service.js";

export async function getVendorEarnings(req, res, next) {
  try {
    const data = await vendorEarningsService.getVendorEarningsReport(
      req.user.id,
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}
