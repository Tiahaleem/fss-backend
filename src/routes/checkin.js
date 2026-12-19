// =========================
// BOARDING CHECK-IN (admin only)
// =========================
// Used by admin-checkin.html at the terminal. Staff scan the QR code
// on a passenger's ticket (or type the reference), see straight away
// whether the ticket is good for today, then mark the passenger as
// boarded.
//
// The protection against a ticket being shared or reused is here, on
// the server: the booking must exist, be paid (confirmed), be for
// TODAY, and not have boarded already. Marking a passenger as boarded
// is a single database step that only succeeds once.

const express = require("express");
const pool = require("../db");
const { requireAdmin } = require("../middleware/requireAuth");

const router = express.Router();

// Accepts a bare reference ("FSS-2R9KD8") or a scanned ticket link
// ("https://fsstransport.com.ng/ticket.html?ref=FSS-2R9KD8").
function cleanReference(raw) {
    const text = String(raw || "").trim();
    const fromLink = text.match(/[?&]ref=([^&#\s]+)/i);
    const reference = fromLink ? decodeURIComponent(fromLink[1]) : text;
    return reference.toUpperCase();
}

async function loadTicket(reference) {
    const result = await pool.query(
        `SELECT
            b.id AS booking_id, b.reference, b.status,
            pb.passenger_name, pb.passenger_phone,
            to_char(pb.travel_date, 'YYYY-MM-DD') AS travel_date,
            pb.travel_date = (now() AT TIME ZONE 'Africa/Lagos')::date AS is_today,
            pb.boarded_at,
            r.from_city, r.to_city,
            t.departure_time,
            term.name AS terminal_name,
            (SELECT string_agg(seat_number, ', ' ORDER BY seat_number) FROM seat_holds WHERE booking_id = b.id) AS seat_numbers
         FROM bookings b
         JOIN passenger_bookings pb ON pb.booking_id = b.id
         JOIN trips t ON t.id = pb.trip_id
         JOIN routes r ON r.id = t.route_id
         JOIN terminals term ON term.id = pb.terminal_id
         WHERE b.reference = $1`,
        [reference]
    );

    return result.rows[0] || null;
}

// Decides what the scanner screen should say about a ticket.
//   ok              -> green, can board
//   already_boarded -> red, this ticket has been used
//   cancelled       -> red, booking was cancelled or refunded
//   wrong_date      -> red, ticket is for another day
function verdictFor(ticket) {
    if (ticket.status !== "confirmed") return "cancelled";
    if (ticket.boarded_at) return "already_boarded";
    if (!ticket.is_today) return "wrong_date";
    return "ok";
}

function present(ticket) {
    return {
        reference: ticket.reference,
        verdict: verdictFor(ticket),
        status: ticket.status,
        passengerName: ticket.passenger_name,
        passengerPhone: ticket.passenger_phone,
        route: `${ticket.from_city} → ${ticket.to_city}`,
        travelDate: ticket.travel_date,
        departureTime: ticket.departure_time ? ticket.departure_time.slice(0, 5) : "",
        seatNumbers: ticket.seat_numbers,
        terminalName: ticket.terminal_name,
        boardedAt: ticket.boarded_at
    };
}

// =========================
// GET /api/checkin/:reference — look a ticket up (doesn't change anything)
// =========================
router.get("/:reference", requireAdmin, async (req, res) => {
    try {
        const ticket = await loadTicket(cleanReference(req.params.reference));

        if (!ticket) {
            return res.status(404).json({ error: "No passenger ticket found for that code." });
        }

        res.json(present(ticket));
    } catch (err) {
        console.error("GET /api/checkin/:reference failed:", err.message);
        res.status(500).json({ error: "Couldn't check that ticket." });
    }
});

// =========================
// POST /api/checkin/:reference/board — mark the passenger as boarded
// =========================
router.post("/:reference/board", requireAdmin, async (req, res) => {
    try {
        const ticket = await loadTicket(cleanReference(req.params.reference));

        if (!ticket) {
            return res.status(404).json({ error: "No passenger ticket found for that code." });
        }

        const verdict = verdictFor(ticket);
        if (verdict !== "ok") {
            return res.status(409).json({ error: "This ticket can't be boarded.", ...present(ticket) });
        }

        // Only succeeds if nobody boarded this ticket in the meantime
        // (e.g. two staff phones scanning the same ticket at once).
        const update = await pool.query(
            `UPDATE passenger_bookings
             SET boarded_at = now(), boarded_by = $2
             WHERE booking_id = $1 AND boarded_at IS NULL
             RETURNING boarded_at`,
            [ticket.booking_id, req.user.id]
        );

        if (update.rows.length === 0) {
            const fresh = await loadTicket(ticket.reference);
            return res.status(409).json({ error: "This ticket has already been used.", ...present(fresh) });
        }

        const boarded = await loadTicket(ticket.reference);
        res.json({ boarded: true, ...present(boarded) });
    } catch (err) {
        console.error("POST /api/checkin/:reference/board failed:", err.message);
        res.status(500).json({ error: "Couldn't board that passenger." });
    }
});

module.exports = router;
