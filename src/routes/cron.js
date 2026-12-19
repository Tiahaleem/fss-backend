// =========================
// CRON — scheduled tasks
// =========================
// This endpoint doesn't get called by your website at all — it's
// meant to be visited automatically, every few minutes, by an
// outside scheduling service (like cron-job.org), since Render's
// free tier can't reliably run its own background timer (the server
// falls asleep after 15 minutes with no visitors).
//
// Protected by a shared secret in the URL (?key=...) instead of a
// login, since there's no real "user" making this request — just an
// automated visit. Never share this key publicly.

const express = require("express");
const router = express.Router();
const pool = require("../db");
const { sendDepartureReminderEmail, sendAdvanceReminderEmail } = require("../email");
const { sendDepartureReminderSMS, sendAdvanceReminderSMS } = require("../sms");
const { sendDailyPassengerListIfDue, sendPassengerList, lagosNow, addDays } = require("../passengerList");

const CRON_SECRET = process.env.CRON_SECRET;

// GET /api/cron/send-departure-reminders?key=...
router.get("/send-departure-reminders", (req, res) => {
    if (!CRON_SECRET || req.query.key !== CRON_SECRET) {
        return res.status(401).json({ error: "Invalid or missing key." });
    }

    // Answer cron-job.org straight away. Sending emails and SMS can take
    // longer than its 30-second limit, and a "timed out" result counts as
    // a failure — after enough failures cron-job.org switches the job off.
    // The real work carries on in the background.
    if (reminderRunInProgress) {
        return res.json({ status: "already running" });
    }
    reminderRunInProgress = true;
    res.json({ status: "started" });

    // The reminders and the evening passenger list run side by side —
    // a problem with one never stops the other.
    Promise.allSettled([
        runReminders().catch((err) => console.error("Reminder run failed:", err.message)),
        sendDailyPassengerListIfDue().catch((err) => console.error("Daily passenger list failed:", err.message))
    ]).finally(() => { reminderRunInProgress = false; });
});

// =========================
// GET /api/cron/passenger-list?key=...  — send tomorrow's list NOW
// =========================
// For testing, or to resend: emails the list straight away, without
// waiting for 8 pm. Add &date=YYYY-MM-DD for a different day.
router.get("/passenger-list", async (req, res) => {
    if (!CRON_SECRET || req.query.key !== CRON_SECRET) {
        return res.status(401).json({ error: "Invalid or missing key." });
    }

    const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || "")
        ? req.query.date
        : addDays(lagosNow().date, 1);

    try {
        const summary = await sendPassengerList(date);
        res.json({ sent: true, ...summary });
    } catch (err) {
        console.error("GET /api/cron/passenger-list failed:", err.message);
        res.status(500).json({ error: "Couldn't send the passenger list." });
    }
});

// Stops two overlapping runs from sending the same reminder twice
let reminderRunInProgress = false;

async function runReminders() {
    {
        // Every passenger booking whose trip departs (today's date +
        // that trip's time, both understood as West Africa Time —
        // this business operates in Nigeria, regardless of what
        // timezone the database server itself runs in) within the
        // next 2 hours, and hasn't already had its reminder sent.
        const result = await pool.query(
            `SELECT
                pb.booking_id, pb.passenger_name, pb.passenger_email, pb.passenger_phone,
                b.reference,
                r.from_city, r.to_city, t.departure_time,
                term.name AS terminal_name,
                (SELECT string_agg(seat_number, ', ' ORDER BY seat_number) FROM seat_holds WHERE booking_id = pb.booking_id) AS seat_numbers
             FROM passenger_bookings pb
             JOIN bookings b ON b.id = pb.booking_id
             JOIN trips t ON t.id = pb.trip_id
             JOIN routes r ON r.id = t.route_id
             JOIN terminals term ON term.id = pb.terminal_id
             WHERE pb.reminder_sent_at IS NULL
               AND pb.travel_date = (now() AT TIME ZONE 'Africa/Lagos')::date
               AND (pb.travel_date + t.departure_time) AT TIME ZONE 'Africa/Lagos'
                   BETWEEN now() AND now() + interval '2 hours'`
        );

        let sentCount = 0;

        for (const row of result.rows) {
            const routeText = `${row.from_city} → ${row.to_city}`;
            const departureTimeText = row.departure_time.slice(0, 5);

            const emailResult = await sendDepartureReminderEmail(row.passenger_email, {
                passengerName: row.passenger_name,
                reference: row.reference,
                route: routeText,
                departureTime: departureTimeText,
                pickupTerminal: row.terminal_name,
                seatNumbers: (row.seat_numbers || "").split(", ").filter(Boolean)
            });

            await sendDepartureReminderSMS(row.passenger_phone, {
                route: routeText,
                departureTime: departureTimeText,
                pickupTerminal: row.terminal_name
            });

            // Mark as sent regardless of email success/failure — if
            // Resend genuinely failed, retrying every 5 minutes for
            // the next 2 hours would just spam the same failure.
            // A one-time attempt per booking is the right tradeoff here.
            await pool.query("UPDATE passenger_bookings SET reminder_sent_at = now() WHERE booking_id = $1", [row.booking_id]);

            if (emailResult.success) sentCount++;
        }

        // The NEW early reminder — same idea, but 3 full days before
        // the trip instead of 2 hours before. Tracked with its own
        // separate "sent" column so a booking can genuinely get BOTH
        // reminders, at their own separate times, without either one
        // blocking the other.
        const advanceResult = await pool.query(
            `SELECT
                pb.booking_id, pb.passenger_name, pb.passenger_email, pb.passenger_phone,
                pb.travel_date,
                b.reference,
                r.from_city, r.to_city, t.departure_time,
                term.name AS terminal_name,
                (SELECT string_agg(seat_number, ', ' ORDER BY seat_number) FROM seat_holds WHERE booking_id = pb.booking_id) AS seat_numbers
             FROM passenger_bookings pb
             JOIN bookings b ON b.id = pb.booking_id
             JOIN trips t ON t.id = pb.trip_id
             JOIN routes r ON r.id = t.route_id
             JOIN terminals term ON term.id = pb.terminal_id
             WHERE pb.advance_reminder_sent_at IS NULL
               AND pb.travel_date = (now() AT TIME ZONE 'Africa/Lagos')::date + interval '3 days'`
        );

        let advanceSentCount = 0;

        for (const row of advanceResult.rows) {
            const routeText = `${row.from_city} → ${row.to_city}`;
            const departureTimeText = row.departure_time.slice(0, 5);
            const travelDateText = new Date(row.travel_date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

            const advanceEmailResult = await sendAdvanceReminderEmail(row.passenger_email, {
                passengerName: row.passenger_name,
                reference: row.reference,
                route: routeText,
                travelDate: travelDateText,
                departureTime: departureTimeText,
                pickupTerminal: row.terminal_name,
                seatNumbers: (row.seat_numbers || "").split(", ").filter(Boolean)
            });

            await sendAdvanceReminderSMS(row.passenger_phone, {
                route: routeText,
                travelDate: travelDateText,
                departureTime: departureTimeText,
                pickupTerminal: row.terminal_name
            });

            await pool.query("UPDATE passenger_bookings SET advance_reminder_sent_at = now() WHERE booking_id = $1", [row.booking_id]);

            if (advanceEmailResult.success) advanceSentCount++;
        }

        console.log("Reminder run done:", {
            checked: result.rows.length, sent: sentCount,
            advanceChecked: advanceResult.rows.length, advanceSent: advanceSentCount
        });
    }
}

module.exports = router;
