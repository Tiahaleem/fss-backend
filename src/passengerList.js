// =========================
// DAILY PASSENGER LIST
// =========================
// Every evening from 8:00 pm (Nigeria time), emails the company the
// list of passengers for TOMORROW's trips: one section per trip, with
// each passenger's seat, name, phone, pickup center and reference.
//
// It rides on the reminder job cron-job.org already calls every few
// minutes, so there's nothing new to schedule. Each run checks "is it
// 8 pm or later, and has tomorrow's list not gone out yet?" — the
// list is sent once per day, even if two runs overlap.

const pool = require("./db");
const { sendDailyPassengerListEmail } = require("./email");

const LIST_EMAIL = process.env.PASSENGER_LIST_EMAIL || "fsstransportltd@gmail.com";
const SEND_FROM_HOUR = 20; // 8:00 pm Nigeria time
const SENT_KEY = "passenger_list_sent_for";

// Today's date and the current hour in Nigeria, whatever timezone the
// server itself runs in.
function lagosNow() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date());
    const get = (type) => parts.find((p) => p.type === type).value;
    return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

function addDays(isoDate, days) {
    const d = new Date(`${isoDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

// Every active trip, each with the confirmed passengers booked on it
// for the given date (trips with nobody booked are still listed).
async function buildList(travelDate) {
    const tripsResult = await pool.query(
        `SELECT
            t.id, t.departure_time, t.total_seats,
            r.from_city, r.to_city,
            v.name AS vehicle_name, v.plate_number, v.seats AS vehicle_seats,
            d.name AS driver_name, d.phone AS driver_phone
         FROM trips t
         JOIN routes r ON r.id = t.route_id
         LEFT JOIN vehicles v ON v.id = t.vehicle_id
         LEFT JOIN drivers d ON d.id = t.driver_id
         WHERE t.status = 'active' AND r.status = 'active'
         ORDER BY t.departure_time, r.from_city`
    );

    const passengersResult = await pool.query(
        `SELECT
            pb.trip_id, b.reference,
            pb.passenger_name, pb.passenger_phone,
            term.name AS terminal_name,
            (SELECT string_agg(seat_number, ', ' ORDER BY seat_number) FROM seat_holds WHERE booking_id = b.id) AS seat_numbers,
            (SELECT COUNT(*) FROM seat_holds WHERE booking_id = b.id) AS seat_count
         FROM passenger_bookings pb
         JOIN bookings b ON b.id = pb.booking_id
         LEFT JOIN terminals term ON term.id = pb.terminal_id
         WHERE pb.travel_date = $1 AND b.status = 'confirmed'
         ORDER BY pb.passenger_name`,
        [travelDate]
    );

    return tripsResult.rows.map((trip) => {
        const passengers = passengersResult.rows
            .filter((p) => p.trip_id === trip.id)
            .sort((a, b) => String(a.seat_numbers).localeCompare(String(b.seat_numbers), undefined, { numeric: true }));

        return {
            route: `${trip.from_city} → ${trip.to_city}`,
            departureTime: trip.departure_time ? trip.departure_time.slice(0, 5) : "",
            vehicle: [trip.vehicle_name, trip.plate_number].filter(Boolean).join(" · "),
            driver: [trip.driver_name, trip.driver_phone].filter(Boolean).join(" · "),
            totalSeats: Number(trip.vehicle_seats || trip.total_seats || 0),
            seatsBooked: passengers.reduce((sum, p) => sum + Number(p.seat_count || 0), 0),
            passengers
        };
    });
}

// Sends the list for `travelDate` straight away (no once-a-day check).
async function sendPassengerList(travelDate) {
    const trips = await buildList(travelDate);
    const result = await sendDailyPassengerListEmail(LIST_EMAIL, { travelDate, trips });
    if (result && result.success === false) {
        throw new Error(result.error || "Email didn't send.");
    }
    return { travelDate, trips: trips.length, passengers: trips.reduce((n, t) => n + t.passengers.length, 0) };
}

// Called on every reminder run. Sends tomorrow's list once, from 8 pm.
async function sendDailyPassengerListIfDue() {
    const now = lagosNow();
    if (now.hour < SEND_FROM_HOUR) return null;

    const tomorrow = addDays(now.date, 1);

    // Claim today's send in one database step, so two overlapping runs
    // can't both send it.
    const claim = await pool.query(
        `INSERT INTO site_settings (key, value) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
         WHERE site_settings.value IS DISTINCT FROM EXCLUDED.value
         RETURNING key`,
        [SENT_KEY, tomorrow]
    );
    if (claim.rows.length === 0) return null; // already sent for tomorrow

    try {
        const summary = await sendPassengerList(tomorrow);
        console.log("Daily passenger list sent:", summary);
        return summary;
    } catch (err) {
        // Give the claim back so the next run (a few minutes later) retries.
        await pool.query("UPDATE site_settings SET value = '' WHERE key = $1 AND value = $2", [SENT_KEY, tomorrow]);
        throw err;
    }
}

module.exports = { sendDailyPassengerListIfDue, sendPassengerList, lagosNow, addDays };
