import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const HKDF_INFO = new TextEncoder().encode("driveindia-e2e-v1");

let activeSession = null;
let handshakePromise = null;
let refreshPromise = null;

const authHandlers = {
  expectedRole: null,
  onSessionRefreshed: null,
  onSessionExpired: null,
};

export function setAuthHandlers(handlers) {
  Object.assign(authHandlers, handlers || {});
}

export function isJwtExpired(token, bufferMs = 5000) {
  if (!token || typeof token !== "string") return true;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const normalized = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "="
    );
    const payload = JSON.parse(atob(padded));
    if (!payload?.exp) return false;
    return payload.exp * 1000 <= Date.now() + bufferMs;
  } catch {
    return false;
  }
}

export function getJwtRemainingMs(token) {
  if (!token || typeof token !== "string") return 0;
  const parts = token.split(".");
  if (parts.length !== 3) return 0;
  try {
    const normalized = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "="
    );
    const payload = JSON.parse(atob(padded));
    if (!payload?.exp) return 0;
    return Math.max(0, payload.exp * 1000 - Date.now());
  } catch {
    return 0;
  }
}

function bytesToBase64(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function performHandshake() {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL is not configured.");
  }

  const keyPair = await window.crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );

  const clientRawPub = await window.crypto.subtle.exportKey(
    "raw",
    keyPair.publicKey
  );

  const response = await axios.post(
    `${API_BASE_URL}/security/handshake`,
    { clientPublicKey: bytesToBase64(clientRawPub) },
    { withCredentials: true }
  );

  const { sessionId, serverPublicKey, salt, expiresInMs } =
    response.data?.data || {};

  if (!sessionId || !serverPublicKey || !salt) {
    throw new Error("Invalid security handshake response from server.");
  }

  const serverPubKey = await window.crypto.subtle.importKey(
    "raw",
    base64ToBytes(serverPublicKey),
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  const sharedBits = await window.crypto.subtle.deriveBits(
    { name: "ECDH", public: serverPubKey },
    keyPair.privateKey,
    256
  );

  const hkdfBaseKey = await window.crypto.subtle.importKey(
    "raw",
    sharedBits,
    "HKDF",
    false,
    ["deriveKey"]
  );

  const aesKey = await window.crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: base64ToBytes(salt),
      info: HKDF_INFO,
    },
    hkdfBaseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );

  activeSession = {
    sessionId,
    aesKey,
    expiresAt: Date.now() + (expiresInMs || 25 * 60 * 1000) - 30000,
  };
  return activeSession;
}

async function getEncryptionSession(forceRefresh = false) {
  if (
    !forceRefresh &&
    activeSession &&
    activeSession.expiresAt > Date.now()
  ) {
    return activeSession;
  }

  if (!handshakePromise || forceRefresh) {
    handshakePromise = performHandshake().finally(() => {
      handshakePromise = null;
    });
  }
  return handshakePromise;
}

async function encryptPayload(aesKey, data) {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const encryptedBuf = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    encoded
  );
  return {
    encrypted: true,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(encryptedBuf),
  };
}

async function decryptPayload(aesKey, envelope) {
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const decryptedBuf = await window.crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    aesKey,
    ciphertext
  );
  return JSON.parse(new TextDecoder().decode(decryptedBuf));
}

export async function refreshAuthSession() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await encryptedRequest({
        method: "POST",
        path: "/auth/refresh",
        retryOnAuthExpire: false,
      });

      if (
        !res?.token ||
        !res?.user ||
        (authHandlers.expectedRole &&
          res.user.role !== authHandlers.expectedRole)
      ) {
        authHandlers.onSessionExpired?.();
        throw new Error("Session expired. Please sign in again.");
      }

      authHandlers.onSessionRefreshed?.(res);
      return res;
    } catch (err) {
      authHandlers.onSessionExpired?.();
      throw err;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

const AUTH_EXEMPT_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/send-otp",
  "/auth/verify-otp",
  "/auth/reset-password",
  "/auth/refresh",
  "/auth/logout",
  "/vendors/register",
]);

export async function encryptedRequest({
  method = "GET",
  path,
  data,
  params,
  token,
  retryOnKeyExpire = true,
  retryOnAuthExpire = true,
}) {
  let effectiveToken = token;
  if (
    effectiveToken &&
    retryOnAuthExpire &&
    !AUTH_EXEMPT_PATHS.has(path) &&
    isJwtExpired(effectiveToken, 5000)
  ) {
    const refreshed = await refreshAuthSession();
    effectiveToken = refreshed.token;
  }

  const session = await getEncryptionSession();
  const headers = {
    "x-session-id": session.sessionId,
    "x-encrypted-payload": "1",
  };
  if (effectiveToken) {
    headers.Authorization = `Bearer ${effectiveToken}`;
  }

  const body =
    data !== undefined && ["POST", "PUT", "PATCH", "DELETE"].includes(method.toUpperCase())
      ? await encryptPayload(session.aesKey, data)
      : undefined;

  try {
    const response = await axios({
      method,
      url: `${API_BASE_URL}${path}`,
      data: body,
      params,
      headers,
      withCredentials: true,
    });

    if (response.data?.encrypted) {
      return await decryptPayload(session.aesKey, response.data);
    }
    return response.data;
  } catch (error) {
    const rawData = error.response?.data;

    if (rawData?.code === "SESSION_KEY_EXPIRED" && retryOnKeyExpire) {
      await getEncryptionSession(true);
      return encryptedRequest({
        method,
        path,
        data,
        params,
        token: effectiveToken,
        retryOnKeyExpire: false,
        retryOnAuthExpire,
      });
    }

    let decryptedError = null;
    if (rawData?.encrypted) {
      try {
        decryptedError = await decryptPayload(session.aesKey, rawData);
      } catch {
        decryptedError = null;
      }
    }

    const status = error.response?.status;
    const errorCode = decryptedError?.code || rawData?.code;
    const errorMessage =
      decryptedError?.message ||
      rawData?.message ||
      error.message ||
      "Network or server error.";

    if (
      status === 401 &&
      errorCode !== "SESSION_KEY_EXPIRED" &&
      !AUTH_EXEMPT_PATHS.has(path)
    ) {
      if (retryOnAuthExpire && errorCode !== "SESSION_REVOKED") {
        const refreshed = await refreshAuthSession();
        return encryptedRequest({
          method,
          path,
          data,
          params,
          token: refreshed.token,
          retryOnKeyExpire,
          retryOnAuthExpire: false,
        });
      }
      authHandlers.onSessionExpired?.();
      throw new Error("Your session has expired. Please sign in again.", {
        cause: error,
      });
    }

    throw new Error(errorMessage, { cause: error });
  }
}

export async function fetchHealthStatus() {
  if (!API_BASE_URL) {
    throw new Error("API URL missing");
  }
  const response = await axios.get(`${API_BASE_URL}/health`, {
    withCredentials: true,
  });
  return response.data;
}
