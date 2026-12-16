import { env } from "../../config/env.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as authService from "./auth.service.js";

function getCookieOptions(maxAgeMs) {
  const isProd = env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "strict" : "lax",
    maxAge: maxAgeMs,
    path: "/",
  };
}

function attachAuthCookies(res, accessToken, refreshToken) {
  res.cookie("accessToken", accessToken, getCookieOptions(15 * 60 * 1000));
  res.cookie(
    "refreshToken",
    refreshToken,
    getCookieOptions(7 * 24 * 60 * 60 * 1000)
  );
}

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerCustomer(req.body);
  res.status(201).json({
    success: true,
    ...result,
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginCustomer(req.body);
  attachAuthCookies(res, result.accessToken, result.refreshToken);
  res.status(200).json({
    success: true,
    token: result.accessToken,
    user: result.user,
  });
});

export const sendOtp = asyncHandler(async (req, res) => {
  const result = await authService.sendCustomerOtp(req.body);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const result = await authService.verifyCustomerOtp(req.body);
  attachAuthCookies(res, result.accessToken, result.refreshToken);
  res.status(200).json({
    success: true,
    token: result.accessToken,
    user: result.user,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetCustomerPassword(req.body);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const refreshSession = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  const result = await authService.refreshCustomerSession(refreshToken);
  attachAuthCookies(res, result.accessToken, result.refreshToken);
  res.status(200).json({
    success: true,
    token: result.accessToken,
    user: result.user,
  });
});

export const logout = asyncHandler(async (req, res) => {
  const clearOpts = getCookieOptions(0);
  res.clearCookie("accessToken", clearOpts);
  res.clearCookie("refreshToken", clearOpts);
  res.status(200).json({
    success: true,
    message: "Signed out successfully",
  });
});
