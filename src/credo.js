const crypto = require("crypto");
// =========================
// CREDO REQUEST HELPER (shared)
// =========================
// Same idea as flutterwave.js — one place that knows Credo's address,
// how it wants its keys, and how its errors look.
//
// Two things that are different from Flutterwave:
//   - Credo wants the key RAW in the Authorization header (no
//     "Bearer " in front).
//   - Starting a payment uses the PUBLIC key; checking a payment uses
//     the SECRET key. Never the other way round.
//
// CREDO_BASE_URL is https://api.credodemo.com while testing and
// https://api.credocentral.com once live — swapping it (plus the two
// keys) on Render is all going live takes.

const CREDO_BASE_URL = (process.env.CREDO_BASE_URL || "https://api.credodemo.com").replace(/\/+$/, "");

async function credoRequest(path, { method = "GET", body, useSecretKey = false } = {}) {
    const key = useSecretKey ? process.env.CREDO_SECRET_KEY : process.env.CREDO_PUBLIC_KEY;

    if (!key) {
        const err = new Error("Credo payments aren't set up yet. Please choose another payment option.");
        err.status = 503;
        throw err;
    }

    const response = await fetch(`${CREDO_BASE_URL}${path}`, {
        method,
        headers: {
            Authorization: key,
            "Content-Type": "application/json"
        },
        body: body ? JSON.stringify(body) : undefined
    });

    let data;
    try {
        data = await response.json();
    } catch {
        data = {};
    }

    if (!response.ok || (typeof data.status === "number" && data.status >= 400)) {
        const err = new Error(data.message || "Credo request failed.");
        err.status = response.ok ? 502 : response.status;
        throw err;
    }

    return data;
}

// Our own reference for each Credo payment. The CRD- prefix is how the
// rest of the system tells a Credo payment apart from a Flutterwave
// one (FLW-) or an old Paystack one.
function generateCredoRef() {
    return `CRD-${Date.now()}-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
}

// Credo signs every webhook with X-Credo-Signature = SHA-512 of
// (secret key + business code). Only checked when CREDO_BUSINESS_CODE
// is set — and even without it, a webhook can never create a booking
// on its own word: every one is re-checked directly with Credo first.
function isValidWebhookSignature(signature) {
    const secretKey = process.env.CREDO_SECRET_KEY;
    const businessCode = process.env.CREDO_BUSINESS_CODE;

    if (!businessCode) return true;
    if (!signature || !secretKey) return false;

    const expected = crypto.createHash("sha512").update(secretKey + businessCode).digest("hex");
    const given = String(signature).toLowerCase();

    if (given.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

module.exports = { credoRequest, generateCredoRef, isValidWebhookSignature };
