// =========================
// EMAIL SERVICE (Resend)
// =========================
// Real email sending — replaces the "_devCode shown on screen"
// placeholder from before. Templates here are parameterized versions
// of the original static designs (email-verification.html,
// email-receipt.html, email-departed.html).
//
// IMPORTANT LIMITATION, same as documented at the top of the
// project: without verifying your own domain on Resend, the free
// tier only delivers to the exact email address you signed up with.
// Test using your own real email, not a fake one.
//
// Also: the logo URL below points at your real GitHub Pages site
// (email clients can't load local files, they need a real public
// URL) — update it if your site ever moves elsewhere.

const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = "FSS Transport <noreply@fsstransport.com.ng>"; // your own verified domain — works for every real customer now
const LOGO_URL = "https://tiahaleem.github.io/Fss/img/ffs_bg_removal.png";
const SITE_URL = "https://fsstransport.com.ng";

// Wraps every send with the same error handling — Resend returns
// errors as { error: {...} } rather than always throwing, so both
// cases need checking. Logs but never throws, so a failed email
// never breaks the actual booking/signup it's attached to.
async function send(to, subject, html) {
    try {
        const result = await resend.emails.send({ from: FROM_EMAIL, to, subject, html });

        if (result.error) {
            console.error(`Email to ${to} failed:`, result.error.message);
            return { success: false, error: result.error.message };
        }

        return { success: true, error: null };
    } catch (err) {
        console.error(`Email to ${to} failed:`, err.message);
        return { success: false, error: err.message };
    }
}

function wrapper(bodyHtml) {
    return `<!DOCTYPE html><html><body style="margin:0; padding:0; background-color:#f7fafc; font-family: Arial, Helvetica, sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f7fafc; padding:30px 0;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:16px; overflow:hidden; max-width:600px; width:100%;">
<tr><td style="background-color:#081f5c; padding:28px 32px;">
<img src="${LOGO_URL}" alt="FSS Transport" height="32" style="display:block;">
</td></tr>
${bodyHtml}
<tr><td style="background-color:#f7fafc; padding:24px 32px; border-top:1px solid #e7edf3;">
<p style="margin:0 0 8px; color:#64748b; font-size:12px; text-align:center;">Questions? Contact <a href="mailto:fsstransportltd@gmail.com" style="color:#08b6d6; text-decoration:none;">fsstransportltd@gmail.com</a></p>
<p style="margin:0; color:#94a3b8; font-size:11px; text-align:center;">FSS Transport Limited · 23 Jibowu Street, Yaba, Lagos, Nigeria</p>
</td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}

async function sendVerificationEmail(to, code) {
    const html = wrapper(`
<tr><td style="padding:36px 32px 8px;" align="center">
<p style="margin:0 0 6px; color:#0f172a; font-size:18px; font-weight:bold;">Verify your email</p>
<p style="margin:0; color:#64748b; font-size:14px; line-height:1.6;">Enter this code to finish creating your FSS Transport account.</p>
</td></tr>
<tr><td style="padding:24px 32px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#f8fafc; border:1px dashed #d9e2ec; border-radius:12px; padding:18px 36px;">
<span style="font-size:28px; font-weight:bold; letter-spacing:6px; color:#081f5c;">${code}</span>
</td></tr></table>
</td></tr>
<tr><td style="padding:0 32px 32px;" align="center">
<p style="margin:0; color:#94a3b8; font-size:12px; line-height:1.6;">This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.</p>
</td></tr>
    `);

    return send(to, "Verify your email — FSS Transport", html);
}

async function sendPasswordResetEmail(to, code) {
    const html = wrapper(`
<tr><td style="padding:36px 32px 8px;" align="center">
<p style="margin:0 0 6px; color:#0f172a; font-size:18px; font-weight:bold;">Reset your password</p>
<p style="margin:0; color:#64748b; font-size:14px; line-height:1.6;">Enter this code to choose a new password for your FSS Transport account.</p>
</td></tr>
<tr><td style="padding:24px 32px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#f8fafc; border:1px dashed #d9e2ec; border-radius:12px; padding:18px 36px;">
<span style="font-size:28px; font-weight:bold; letter-spacing:6px; color:#081f5c;">${code}</span>
</td></tr></table>
</td></tr>
<tr><td style="padding:0 32px 32px;" align="center">
<p style="margin:0; color:#94a3b8; font-size:12px; line-height:1.6;">This code expires in 10 minutes. If you didn't request this, your password is still safe — just ignore this email.</p>
</td></tr>
    `);

    return send(to, "Reset your password — FSS Transport", html);
}

async function sendPassengerReceiptEmail(to, { passengerName, reference, route, price, seatNumbers, pickupTerminal, maxLuggageKg }) {
    const html = wrapper(`
<tr><td style="padding:32px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#f0fdf4; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:#16a34a; font-size:14px; font-weight:bold; letter-spacing:.5px;">PAYMENT RECEIVED</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:22px; font-weight:bold;">${price}</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 32px 0;">
<p style="margin:0 0 6px; color:#0f172a; font-size:18px; font-weight:bold;">Thanks for booking, ${passengerName}!</p>
<p style="margin:0; color:#64748b; font-size:14px; line-height:1.6;">Your payment was successful and your seat${seatNumbers.length > 1 ? 's are' : ' is'} confirmed.</p>
</td></tr>
<tr><td style="padding:24px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e7edf3; border-radius:12px;">
<tr><td style="padding:16px 20px; border-bottom:1px solid #e7edf3; color:#64748b; font-size:13px;">Route</td><td style="padding:16px 20px; border-bottom:1px solid #e7edf3; color:#0f172a; font-size:13px; font-weight:bold; text-align:right;">${route}</td></tr>
<tr><td style="padding:16px 20px; border-bottom:1px solid #e7edf3; color:#64748b; font-size:13px;">Pickup</td><td style="padding:16px 20px; border-bottom:1px solid #e7edf3; color:#0f172a; font-size:13px; font-weight:bold; text-align:right;">${pickupTerminal}</td></tr>
<tr><td style="padding:16px 20px; color:#64748b; font-size:13px;">Seat${seatNumbers.length > 1 ? 's' : ''}</td><td style="padding:16px 20px; color:#0f172a; font-size:13px; font-weight:bold; text-align:right;">${seatNumbers.join(', ')}</td></tr>
</table>
</td></tr>
<tr><td style="padding:20px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#fffbeb; border-radius:10px; padding:14px 18px;">
<p style="margin:0; color:#92400e; font-size:13px;"><strong>Luggage allowance:</strong> up to ${maxLuggageKg}kg per passenger.</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 32px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#08b6d6; border-radius:50px;">
<a href="${SITE_URL}/ticket.html?ref=${encodeURIComponent(reference)}" style="display:inline-block; padding:14px 32px; color:#ffffff; font-size:14px; font-weight:bold; text-decoration:none;">Show My Ticket &amp; QR Code</a>
</td></tr></table>
<p style="margin:14px 0 0; font-size:13px;"><a href="${SITE_URL}/track.html?ref=${encodeURIComponent(reference)}" style="color:#08b6d6; text-decoration:underline;">Track your trip</a></p>
</td></tr>
<tr><td style="padding:0 32px 32px;">
<p style="margin:0; color:#64748b; font-size:13px; line-height:1.6; text-align:center;">Reference: <strong>${reference}</strong> — show your ticket's QR code at the terminal, and please arrive 20 minutes before departure with a valid photo ID.</p>
</td></tr>
    `);

    return send(to, `Payment received — ${reference}`, html);
}

async function sendParcelReceiptEmail(to, { senderName, reference, route, price, receiverName }) {
    const html = wrapper(`
<tr><td style="padding:32px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#f0fdf4; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:#16a34a; font-size:14px; font-weight:bold; letter-spacing:.5px;">PICKUP BOOKED</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:22px; font-weight:bold;">${price}</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 32px 0;">
<p style="margin:0 0 6px; color:#0f172a; font-size:18px; font-weight:bold;">Thanks, ${senderName}!</p>
<p style="margin:0; color:#64748b; font-size:14px; line-height:1.6;">Your parcel pickup is scheduled and on its way to ${receiverName}.</p>
</td></tr>
<tr><td style="padding:24px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e7edf3; border-radius:12px;">
<tr><td style="padding:16px 20px; color:#64748b; font-size:13px;">Route</td><td style="padding:16px 20px; color:#0f172a; font-size:13px; font-weight:bold; text-align:right;">${route}</td></tr>
</table>
</td></tr>
<tr><td style="padding:28px 32px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#08b6d6; border-radius:50px;">
<a href="${SITE_URL}/track.html?ref=${encodeURIComponent(reference)}" style="display:inline-block; padding:14px 32px; color:#ffffff; font-size:14px; font-weight:bold; text-decoration:none;">Track This Parcel</a>
</td></tr></table>
</td></tr>
<tr><td style="padding:0 32px 32px;">
<p style="margin:0; color:#64748b; font-size:13px; line-height:1.6; text-align:center;">Reference: <strong>${reference}</strong></p>
</td></tr>
    `);

    return send(to, `Pickup booked — ${reference}`, html);
}

async function sendDepartedEmail(to, { passengerName, reference, route, departedTime }) {
    const html = wrapper(`
<tr><td style="padding:32px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#e0f7fa; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:#0799b3; font-size:14px; font-weight:bold; letter-spacing:.5px;">ON THE WAY</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:22px; font-weight:bold;">Departed · ${departedTime}</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 32px 0;">
<p style="margin:0 0 6px; color:#0f172a; font-size:18px; font-weight:bold;">You're on your way, ${passengerName}!</p>
<p style="margin:0; color:#64748b; font-size:14px; line-height:1.6;">Your ${route} trip just departed. Follow the live timeline anytime.</p>
</td></tr>
<tr><td style="padding:28px 32px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#08b6d6; border-radius:50px;">
<a href="${SITE_URL}/track.html?ref=${encodeURIComponent(reference)}" style="display:inline-block; padding:14px 32px; color:#ffffff; font-size:14px; font-weight:bold; text-decoration:none;">Track This Trip</a>
</td></tr></table>
</td></tr>
    `);

    return send(to, `You're on your way — ${reference}`, html);
}

async function sendWaitlistNotificationEmail(to, { name, route, travelDate, departureTime, tripId, travelDateRaw }) {
    const html = wrapper(`
<tr><td style="padding:32px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#e6f7fa; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:#0891a8; font-size:14px; font-weight:bold; letter-spacing:.5px;">A SEAT JUST OPENED UP</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:22px; font-weight:bold;">${route} · ${travelDate}</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 32px 0;">
<p style="margin:0 0 6px; color:#0f172a; font-size:18px; font-weight:bold;">Good news, ${name || "there"}!</p>
<p style="margin:0; color:#64748b; font-size:14px; line-height:1.6;">A seat just opened up on the trip you were waiting for — departing at ${departureTime} on ${travelDate}. Seats go fast once a trip fills up again, so it's worth booking soon if you still want it.</p>
</td></tr>
<tr><td style="padding:28px 32px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#08b6d6; border-radius:50px;">
<a href="${SITE_URL}/select_a_seat.html?trip=${encodeURIComponent(tripId)}&date=${encodeURIComponent(travelDateRaw)}" style="display:inline-block; padding:14px 32px; color:#ffffff; font-size:14px; font-weight:bold; text-decoration:none;">Book This Seat Now</a>
</td></tr></table>
</td></tr>
<tr><td style="padding:0 32px 28px;">
<p style="margin:0; color:#94a3b8; font-size:12px; text-align:center;">This spot isn't reserved for you — it's first come, first served, same as any other seat.</p>
</td></tr>
    `);

    return send(to, `A seat just opened up — ${route} on ${travelDate}`, html);
}

async function sendAdvanceReminderEmail(to, { passengerName, reference, route, travelDate, departureTime, pickupTerminal, seatNumbers }) {
    const html = wrapper(`
<tr><td style="padding:32px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#e6f7fa; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:#0891a8; font-size:14px; font-weight:bold; letter-spacing:.5px;">COMING UP IN 3 DAYS</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:22px; font-weight:bold;">${route} · ${travelDate}</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 32px 0;">
<p style="margin:0 0 6px; color:#0f172a; font-size:18px; font-weight:bold;">Just a heads up, ${passengerName}!</p>
<p style="margin:0; color:#64748b; font-size:14px; line-height:1.6;">Your trip is coming up in 3 days. Here's what's booked, so you can start planning ahead:</p>
</td></tr>
<tr><td style="padding:20px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e7edf3; border-radius:12px;">
<tr><td style="padding:16px 20px; border-bottom:1px solid #e7edf3;"><p style="margin:0; color:#64748b; font-size:13px;">Departure Time</p><p style="margin:2px 0 0; color:#0f172a; font-size:15px; font-weight:bold;">${departureTime}</p></td></tr>
<tr><td style="padding:16px 20px; border-bottom:1px solid #e7edf3;"><p style="margin:0; color:#64748b; font-size:13px;">Pickup Center</p><p style="margin:2px 0 0; color:#0f172a; font-size:15px; font-weight:bold;">${pickupTerminal}</p></td></tr>
<tr><td style="padding:16px 20px; border-bottom:1px solid #e7edf3;"><p style="margin:0; color:#64748b; font-size:13px;">Seat${seatNumbers.length > 1 ? "s" : ""}</p><p style="margin:2px 0 0; color:#0f172a; font-size:15px; font-weight:bold;">${seatNumbers.join(", ")}</p></td></tr>
<tr><td style="padding:16px 20px;"><p style="margin:0; color:#64748b; font-size:13px;">Reference</p><p style="margin:2px 0 0; color:#0f172a; font-size:15px; font-weight:bold;">${reference}</p></td></tr>
</table>
</td></tr>
<tr><td style="padding:16px 32px 0;"><p style="margin:0; color:#64748b; font-size:13px; line-height:1.7;">On the day, please arrive at your pickup center 20 minutes early, and bring a valid ID.</p></td></tr>
<tr><td style="padding:28px 32px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#08b6d6; border-radius:50px;">
<a href="${SITE_URL}/track.html?ref=${encodeURIComponent(reference)}" style="display:inline-block; padding:14px 32px; color:#ffffff; font-size:14px; font-weight:bold; text-decoration:none;">View Your Booking</a>
</td></tr></table>
</td></tr>
    `);

    return send(to, `Your trip is coming up — ${route} on ${travelDate}`, html);
}

async function sendDepartureReminderEmail(to, { passengerName, reference, route, departureTime, pickupTerminal, seatNumbers }) {
    const html = wrapper(`
<tr><td style="padding:32px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#fff7e0; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:#b38600; font-size:14px; font-weight:bold; letter-spacing:.5px;">DEPARTING SOON</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:22px; font-weight:bold;">${route} · ${departureTime}</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 32px 0;">
<p style="margin:0 0 6px; color:#0f172a; font-size:18px; font-weight:bold;">Almost time to go, ${passengerName}!</p>
<p style="margin:0; color:#64748b; font-size:14px; line-height:1.6;">Your trip leaves in about 2 hours. A quick checklist before you head out:</p>
</td></tr>
<tr><td style="padding:20px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e7edf3; border-radius:12px;">
<tr><td style="padding:16px 20px; border-bottom:1px solid #e7edf3;"><p style="margin:0; color:#64748b; font-size:13px;">Pickup Center</p><p style="margin:2px 0 0; color:#0f172a; font-size:15px; font-weight:bold;">${pickupTerminal}</p></td></tr>
<tr><td style="padding:16px 20px; border-bottom:1px solid #e7edf3;"><p style="margin:0; color:#64748b; font-size:13px;">Seat${seatNumbers.length > 1 ? "s" : ""}</p><p style="margin:2px 0 0; color:#0f172a; font-size:15px; font-weight:bold;">${seatNumbers.join(", ")}</p></td></tr>
<tr><td style="padding:16px 20px;"><p style="margin:0; color:#64748b; font-size:13px;">Reference</p><p style="margin:2px 0 0; color:#0f172a; font-size:15px; font-weight:bold;">${reference}</p></td></tr>
</table>
</td></tr>
<tr><td style="padding:20px 32px 0;">
<p style="margin:0; color:#64748b; font-size:13px; line-height:1.7;">Please arrive at your pickup center 20 minutes early, and bring a valid ID.</p>
</td></tr>
<tr><td style="padding:28px 32px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#08b6d6; border-radius:50px;">
<a href="${SITE_URL}/track.html?ref=${encodeURIComponent(reference)}" style="display:inline-block; padding:14px 32px; color:#ffffff; font-size:14px; font-weight:bold; text-decoration:none;">View Your Booking</a>
</td></tr></table>
</td></tr>
    `);

    return send(to, `Departing soon — ${route} at ${departureTime}`, html);
}

async function sendCancellationEmail(to, { name, reference, description }) {
    const html = wrapper(`
<tr><td style="padding:32px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#f1f5f9; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:#64748b; font-size:14px; font-weight:bold; letter-spacing:.5px;">BOOKING CANCELLED</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:22px; font-weight:bold;">${reference}</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 32px 0;">
<p style="margin:0 0 6px; color:#0f172a; font-size:18px; font-weight:bold;">This booking has been cancelled, ${name}.</p>
<p style="margin:0; color:#64748b; font-size:14px; line-height:1.6;">Your ${description} (${reference}) is no longer active. If you didn't request this, or you were expecting a refund, please get in touch.</p>
</td></tr>
<tr><td style="padding:28px 32px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#08b6d6; border-radius:50px;">
<a href="${SITE_URL}/contact.html" style="display:inline-block; padding:14px 32px; color:#ffffff; font-size:14px; font-weight:bold; text-decoration:none;">Contact Support</a>
</td></tr></table>
</td></tr>
    `);

    return send(to, `Booking cancelled — ${reference}`, html);
}

async function sendRefundEmail(to, { name, reference, amount }) {
    const html = wrapper(`
<tr><td style="padding:32px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#dcfce7; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:#16a34a; font-size:14px; font-weight:bold; letter-spacing:.5px;">REFUND PROCESSED</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:22px; font-weight:bold;">${amount}</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 32px 0;">
<p style="margin:0 0 6px; color:#0f172a; font-size:18px; font-weight:bold;">Your refund is on its way, ${name}.</p>
<p style="margin:0; color:#64748b; font-size:14px; line-height:1.6;">We've processed a refund of ${amount} for booking ${reference}. It can take a few business days to reflect on your card or account, depending on your bank.</p>
</td></tr>
<tr><td style="padding:28px 32px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#08b6d6; border-radius:50px;">
<a href="${SITE_URL}/contact.html" style="display:inline-block; padding:14px 32px; color:#ffffff; font-size:14px; font-weight:bold; text-decoration:none;">Contact Support</a>
</td></tr></table>
</td></tr>
    `);

    return send(to, `Refund processed — ${reference}`, html);
}

async function sendChatReplyEmail(to, { customerName, message }) {
    const html = wrapper(`
<tr><td style="padding:32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#e6f7fa; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:#0891a8; font-size:14px; font-weight:bold; letter-spacing:.5px;">NEW REPLY</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:18px; font-weight:bold;">FSS Transport replied to your message</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:0 32px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e7edf3; border-radius:12px;">
<tr><td style="padding:16px 20px;"><p style="margin:0; color:#64748b; font-size:13px;">Their reply</p><p style="margin:6px 0 0; color:#0f172a; font-size:15px;">${message}</p></td></tr>
</table>
</td></tr>
<tr><td style="padding:0 32px 28px;" align="center">
<p style="margin:0; color:#64748b; font-size:13px;">Reply on the site to keep the conversation going — just reopen the chat widget.</p>
</td></tr>
    `);

    return send(to, `FSS Transport replied to your message`, html);
}

async function sendNewChatAlertEmail(to, { customerName, message, conversationId }) {
    const html = wrapper(`
<tr><td style="padding:32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:#e6f7fa; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:#0891a8; font-size:14px; font-weight:bold; letter-spacing:.5px;">NEW LIVE CHAT MESSAGE</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:18px; font-weight:bold;">${customerName} just started a conversation</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:0 32px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e7edf3; border-radius:12px;">
<tr><td style="padding:16px 20px;"><p style="margin:0; color:#64748b; font-size:13px;">Their message</p><p style="margin:6px 0 0; color:#0f172a; font-size:15px;">${message}</p></td></tr>
</table>
</td></tr>
<tr><td style="padding:0 32px 28px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#08b6d6; border-radius:50px;">
<a href="${SITE_URL}/admin-chat.html?conversation=${conversationId}" style="display:inline-block; padding:14px 32px; color:#ffffff; font-size:14px; font-weight:bold; text-decoration:none;">Reply Now</a>
</td></tr></table>
</td></tr>
    `);

    return send(to, `💬 New chat from ${customerName}`, html);
}


// Escapes text that came from a customer before it goes into HTML,
// so a name or note can never inject markup into our own alert emails.
function esc(value) {
    return String(value == null ? "" : value)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Internal alert to the company whenever a booking is made, cancelled
// or refunded — event is "new" | "cancelled" | "refunded".
async function sendAdminBookingAlertEmail(to, { booking, event }) {
    const isParcel = booking.type === "parcel";
    const route = booking.from_city && booking.to_city ? `${booking.from_city} → ${booking.to_city}` : "";
    const amount = `₦${(Number(booking.price_kobo || 0) / 100).toLocaleString("en-NG")}`;

    const bookedOn = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit"
    }).format(new Date(booking.created_at));

    const tripDate = booking.travel_date
        ? new Date(`${booking.travel_date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
        : "";

    const headings = {
        new: isParcel ? "NEW PARCEL BOOKING" : "NEW PASSENGER BOOKING",
        cancelled: "BOOKING CANCELLED",
        refunded: "BOOKING REFUNDED"
    };
    const icons = { new: isParcel ? "📦" : "🎫", cancelled: "❌", refunded: "💸" };
    const accent = event === "new" ? "#0891a8" : "#b45309";
    const accentBg = event === "new" ? "#e6f7fa" : "#fef3c7";

    const rows = [];
    const add = (label, value) => {
        if (value === undefined || value === null || value === "") return;
        rows.push(`<tr><td style="padding:12px 20px; border-bottom:1px solid #e7edf3;"><p style="margin:0; color:#64748b; font-size:12px;">${esc(label)}</p><p style="margin:2px 0 0; color:#0f172a; font-size:15px; font-weight:bold;">${esc(value)}</p></td></tr>`);
    };

    add("Reference", booking.reference);
    add("Route", route);
    if (isParcel) {
        add("Sender", booking.sender_name);
        add("Sender phone", booking.sender_phone);
        add("Sender email", booking.sender_email);
        add("Recipient", booking.receiver_name);
        add("Recipient phone", booking.receiver_phone);
        add("Parcel", booking.description);
        add("Weight", booking.weight_kg ? `${booking.weight_kg} kg` : "");
        add("Declared value", booking.declared_value_kobo ? `₦${(Number(booking.declared_value_kobo) / 100).toLocaleString("en-NG")}` : "");
    } else {
        add("Passenger", booking.passenger_name);
        add("Phone", booking.passenger_phone);
        add("Email", booking.passenger_email);
        add("Trip date", tripDate);
        add("Departure time", booking.departure_time ? booking.departure_time.slice(0, 5) : "");
        add("Seat(s)", booking.seat_numbers);
        add("Pickup center", booking.terminal_name);
    }
    add("Amount", amount);
    add("Status", booking.status);
    add("Booked on", bookedOn);

    const who = isParcel ? booking.sender_name : booking.passenger_name;

    const html = wrapper(`
<tr><td style="padding:32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:${accentBg}; border-radius:12px; padding:20px 24px;">
<p style="margin:0; color:${accent}; font-size:14px; font-weight:bold; letter-spacing:.5px;">${headings[event]}</p>
<p style="margin:8px 0 0; color:#0f172a; font-size:18px; font-weight:bold;">${esc(who)} · ${esc(route)}</p>
</td></tr></table>
</td></tr>
<tr><td style="padding:0 32px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e7edf3; border-radius:12px;">
${rows.join("\n")}
</table>
</td></tr>
<tr><td style="padding:0 32px 28px;" align="center">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background-color:#08b6d6; border-radius:50px;">
<a href="${SITE_URL}/admin-bookings.html" style="display:inline-block; padding:14px 32px; color:#ffffff; font-size:14px; font-weight:bold; text-decoration:none;">Open Admin Bookings</a>
</td></tr></table>
</td></tr>
    `);

    const subjectBits = [route, tripDate && !isParcel ? booking.travel_date : "", booking.reference].filter(Boolean).join(" · ");
    const prefix = { new: "New booking", cancelled: "Cancelled", refunded: "Refunded" }[event];

    return send(to, `${icons[event]} ${prefix}: ${subjectBits}`, html);
}

// Evening email to the company: tomorrow's passengers, one section per
// trip — printable, so staff can carry a paper copy to the terminal.
async function sendDailyPassengerListEmail(to, { travelDate, trips }) {
    const dateText = new Date(`${travelDate}T00:00:00Z`).toLocaleDateString("en-GB", {
        weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
    });

    const totalPassengers = trips.reduce((n, t) => n + t.passengers.length, 0);
    const totalSeats = trips.reduce((n, t) => n + t.seatsBooked, 0);

    const cell = "padding:8px 6px; border-bottom:1px solid #e7edf3; font-size:13px; color:#0f172a; vertical-align:top;";
    const head = "padding:8px 6px; border-bottom:2px solid #d9e2ec; font-size:11px; color:#64748b; text-align:left; text-transform:uppercase; letter-spacing:.4px;";

    const sections = trips.map((trip) => {
        const meta = [trip.vehicle, trip.driver ? `Driver: ${trip.driver}` : ""].filter(Boolean).map(esc).join(" &nbsp;·&nbsp; ");

        const body = trip.passengers.length === 0
            ? `<p style="margin:10px 0 0; color:#94a3b8; font-size:13px;">No passengers yet.</p>`
            : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px; border-collapse:collapse;">
<tr><th style="${head}">Seat</th><th style="${head}">Passenger</th><th style="${head}">Phone</th><th style="${head}">Pickup</th><th style="${head}">Ref</th></tr>
${trip.passengers.map((p) => `<tr>
<td style="${cell} font-weight:bold;">${esc(p.seat_numbers || "—")}</td>
<td style="${cell}">${esc(p.passenger_name)}</td>
<td style="${cell}"><a href="tel:${esc(p.passenger_phone)}" style="color:#0f172a; text-decoration:none;">${esc(p.passenger_phone)}</a></td>
<td style="${cell}">${esc(p.terminal_name || "")}</td>
<td style="${cell} font-size:12px; color:#475569;">${esc(p.reference)}</td>
</tr>`).join("\n")}
</table>`;

        return `<tr><td style="padding:0 32px 26px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e7edf3; border-radius:12px;"><tr><td style="padding:16px 18px;">
<p style="margin:0; color:#0f172a; font-size:16px; font-weight:bold;">${esc(trip.route)} · ${esc(trip.departureTime)}</p>
<p style="margin:4px 0 0; color:#0891a8; font-size:13px; font-weight:bold;">${trip.seatsBooked} of ${trip.totalSeats || "?"} seats booked</p>
${meta ? `<p style="margin:4px 0 0; color:#64748b; font-size:12px;">${meta}</p>` : ""}
${body}
</td></tr></table>
</td></tr>`;
    }).join("\n");

    const html = wrapper(`
<tr><td style="padding:32px 32px 20px;">
<p style="margin:0; color:#0891a8; font-size:13px; font-weight:bold; letter-spacing:.5px;">TOMORROW'S PASSENGER LIST</p>
<p style="margin:6px 0 0; color:#0f172a; font-size:20px; font-weight:bold;">${esc(dateText)}</p>
<p style="margin:6px 0 0; color:#64748b; font-size:14px;">${totalPassengers} booking${totalPassengers === 1 ? "" : "s"} · ${totalSeats} seat${totalSeats === 1 ? "" : "s"} across ${trips.length} trip${trips.length === 1 ? "" : "s"}</p>
</td></tr>
${trips.length ? sections : `<tr><td style="padding:0 32px 26px;"><p style="margin:0; color:#94a3b8;">No active trips.</p></td></tr>`}
<tr><td style="padding:0 32px 28px;">
<p style="margin:0; color:#94a3b8; font-size:12px; line-height:1.6;">Bookings made after this email was sent aren't on it. Scan tickets with Admin → Check-in to be sure.</p>
</td></tr>
    `);

    return send(to, `🧾 Passenger list for ${dateText}: ${totalSeats} seat${totalSeats === 1 ? "" : "s"} booked`, html);
}

module.exports = {
    sendVerificationEmail,
    sendPassengerReceiptEmail,
    sendParcelReceiptEmail,
    sendDepartedEmail,
    sendDepartureReminderEmail,
    sendAdvanceReminderEmail,
    sendWaitlistNotificationEmail,
    sendNewChatAlertEmail,
    sendChatReplyEmail,
    sendCancellationEmail,
    sendRefundEmail,
    sendPasswordResetEmail,
    sendAdminBookingAlertEmail,
    sendDailyPassengerListEmail
};
