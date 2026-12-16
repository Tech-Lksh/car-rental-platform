import * as vendorPayoutService from "./vendorPayout.service.js";

export async function getPayoutsOverview(req, res, next) {
  try {
    const data = await vendorPayoutService.getVendorPayoutsOverview(
      req.user.id,
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function updateBankAccount(req, res, next) {
  try {
    const data = await vendorPayoutService.updateVendorBankAccount(
      req.user.id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: "Settlement bank account updated and encrypted.",
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function requestPayout(req, res, next) {
  try {
    const data = await vendorPayoutService.requestVendorPayout(
      req.user.id,
      req.body
    );
    return res.status(201).json({
      success: true,
      message: `Payout request ${data.payoutCode} submitted.`,
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function cancelPayout(req, res, next) {
  try {
    const data = await vendorPayoutService.cancelVendorPayout(
      req.user.id,
      req.params.payoutId
    );
    return res.status(200).json({
      success: true,
      message: `Payout request ${data.payoutCode} cancelled and funds returned to withdrawable balance.`,
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function processPayoutAdmin(req, res, next) {
  try {
    const data = await vendorPayoutService.processVendorPayoutAdmin(
      req.user.id,
      req.params.payoutId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Payout ${data.payoutCode} marked as ${data.status}.`,
      data,
    });
  } catch (error) {
    return next(error);
  }
}
