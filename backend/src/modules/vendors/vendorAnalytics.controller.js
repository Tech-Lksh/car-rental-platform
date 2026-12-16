import * as vendorAnalyticsService from "./vendorAnalytics.service.js";

export async function getVendorAnalytics(req, res, next) {
  try {
    const data = await vendorAnalyticsService.getVendorAnalytics(
      req.user.id,
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}
