const E164_PATTERN = /^\+[1-9]\d{7,14}$/;

function isTwilioConfigured() {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      (process.env.TWILIO_MESSAGING_SERVICE_SID || process.env.TWILIO_FROM_NUMBER)
  );
}

export async function sendSupportThankYouSms(supabaseAdmin, reference) {
  if (!supabaseAdmin || !isTwilioConfigured()) return { sent: false };

  const { data: payment, error: claimError } = await supabaseAdmin
    .from('support_payments')
    .update({ sms_status: 'sending' })
    .eq('reference', reference)
    .eq('payment_status', 'success')
    .eq('sms_consent', true)
    .in('sms_status', ['pending', 'failed'])
    .not('contributor_phone', 'is', null)
    .select('reference, contributor_phone, amount, currency')
    .maybeSingle();

  if (claimError) {
    console.error('Unable to claim thank-you SMS delivery:', claimError.message);
    return { sent: false };
  }
  if (!payment) return { sent: false };

  const phone = String(payment.contributor_phone || '').trim();
  if (!E164_PATTERN.test(phone)) {
    console.error('Thank-you SMS skipped: supporter phone is not a valid E.164 number.');
    const { error } = await supabaseAdmin
      .from('support_payments')
      .update({ sms_status: 'failed' })
      .eq('reference', reference);
    if (error) console.error('Unable to record failed SMS status:', error.message);
    return { sent: false };
  }

  const amount = Number(payment.amount);
  const amountText = Number.isFinite(amount) ? amount.toFixed(2) : '';
  const body = `Thank you for supporting Victor Tech Solution! Your ${payment.currency} ${amountText} contribution is confirmed. We appreciate your support.`;
  const form = new URLSearchParams({
    To: phone,
    Body: body,
  });
  const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;
  if (messagingServiceSid) {
    form.set('MessagingServiceSid', messagingServiceSid);
  } else {
    form.set('From', process.env.TWILIO_FROM_NUMBER);
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const auth = Buffer.from(
    `${accountSid}:${process.env.TWILIO_AUTH_TOKEN}`
  ).toString('base64');

  try {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form,
        signal: AbortSignal.timeout(10_000),
      }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result?.sid) {
      console.error('Twilio could not send thank-you SMS:', result?.code || response.status);
      const { error } = await supabaseAdmin
        .from('support_payments')
        .update({ sms_status: 'failed' })
        .eq('reference', reference);
      if (error) console.error('Unable to record failed SMS status:', error.message);
      return { sent: false };
    }

    const { error } = await supabaseAdmin
      .from('support_payments')
      .update({ sms_status: 'sent', sms_sent_at: new Date().toISOString() })
      .eq('reference', reference);
    if (error) {
      console.error('Twilio sent SMS but its delivery status could not be recorded:', error.message);
    }
    return { sent: true };
  } catch (error) {
    console.error('Twilio thank-you SMS request failed:', error?.message || error);
    const { error: updateError } = await supabaseAdmin
      .from('support_payments')
      .update({ sms_status: 'failed' })
      .eq('reference', reference);
    if (updateError) {
      console.error('Unable to record failed SMS status:', updateError.message);
    }
    return { sent: false };
  }
}
