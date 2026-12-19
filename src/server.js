// =========================
// FSS TRANSPORT API — SERVER
// =========================

require("dotenv").config();

const { sendErrorAlert } = require("./alerts");

// Every route file already logs real errors via console.error in
// its catch blocks — overriding it here means every one of those
// existing calls ALSO emails the admin, without needing to go
// through and individually change dozens of files. The original
// console.error still runs first, so server logs look exactly the
// same as before.
const originalConsoleError = console.error.bind(console);
console.error = (...args) => {
    originalConsoleError(...args);

    const context = typeof args[0] === "string" ? args[0] : "Unknown error";
    const errorArg = args.find(a => a instanceof Error) || args[1] || new Error(String(args[0]));
    sendErrorAlert(context, errorArg);
};

// Belt-and-suspenders: catches genuinely uncaught errors that never
// even reached a try/catch at all, which console.error alone
// wouldn't see.
process.on("uncaughtException", (err) => {
    originalConsoleError("Uncaught exception:", err);
    sendErrorAlert("Uncaught exception", err);
});

process.on("unhandledRejection", (reason) => {
    originalConsoleError("Unhandled promise rejection:", reason);
    sendErrorAlert("Unhandled promise rejection", reason instanceof Error ? reason : new Error(String(reason)));
});

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const routesRouter = require("./routes/routes");
const terminalsRouter = require("./routes/terminals");
const tripsRouter = require("./routes/trips");
const authRouter = require("./routes/auth");
const seatsRouter = require("./routes/seats");
const bookingsRouter = require("./routes/bookings");
const eventsRouter = require("./routes/events");
const paymentsRouter = require("./routes/payments");
const cronRouter = require("./routes/cron");
const { generalLimiter } = require("./rateLimiters");
const analyticsRouter = require("./routes/analytics");
const reviewsRouter = require("./routes/reviews");
const vehiclesRouter = require("./routes/vehicles");
const driversRouter = require("./routes/drivers");
const promoCodesRouter = require("./routes/promo-codes");
const waitlistRouter = require("./routes/waitlist");
const chatRouter = require("./routes/chat");
const settingsRouter = require("./routes/settings");
const sheetsRouter = require("./routes/google-sheet");
const checkinRouter = require("./routes/checkin");

const app = express();

// Render sits in front of this server as a proxy — without this,
// every request would look like it's coming from Render's own
// internal address instead of the real visitor, and rate limiting
// would either block everyone together or nobody at all.
app.set("trust proxy", 1);

// Sets a batch of standard, well-established security headers on
// every response (stops the site being embedded in a hidden iframe
// elsewhere, stops browsers from guessing file types in ways that
// can be abused, etc.) — one line covers protections that would
// otherwise need to be configured individually.
app.use(helmet());

// Only these origins can call this API — anywhere else gets blocked.
// Includes your live GitHub Pages site AND localhost, so Live Server
// testing keeps working alongside the real deployed site.
const allowedOrigins = [
    "https://tiahaleem.github.io",
    "https://fsstransport.com.ng",
    "http://localhost:5500",
    "http://127.0.0.1:5500"
];

app.use(cors({
    origin: function (origin, callback) {
        // Requests with no Origin header (curl, server-to-server,
        // health checks) are allowed through — browsers always send
        // one, so this doesn't weaken protection against other websites.
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error("Not allowed by CORS"));
        }
    }
}));
app.use(express.json());
app.use(generalLimiter);

// Health check — useful for confirming the server is actually up
// once it's deployed, before worrying about anything else
app.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

app.use("/api/routes", routesRouter);
app.use("/api/terminals", terminalsRouter);
app.use("/api/trips", tripsRouter);
app.use("/api/trips/:tripId/seats", seatsRouter);
app.use("/api/auth", authRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/events", eventsRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/cron", cronRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/vehicles", vehiclesRouter);
app.use("/api/drivers", driversRouter);
app.use("/api/promo-codes", promoCodesRouter);
app.use("/api/waitlist", waitlistRouter);
app.use("/api/chat", chatRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/sheets", sheetsRouter);
app.use("/api/checkin", checkinRouter);

const PORT = process.env.PORT || 4000;

// Catches errors thrown by middleware (like the CORS rejection above)
// and anything else that reaches here uncaught — returns clean JSON
// instead of Express's default HTML error page with a stack trace.
app.use((err, req, res, next) => {
    console.error(err.message);
    res.status(err.status || 500).json({ error: "Something went wrong." });
});

app.listen(PORT, () => {
    console.log(`FSS Transport API running on port ${PORT}`);
});
