// Meta WhatsApp Business Cloud API Adapter + Inbound Resident Bot Parser

const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION || 'v21.0';

export function getWhatsAppIntegrationStatus() {
  const configured = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
  return {
    provider: 'Meta WhatsApp Business Cloud API',
    configured,
    mode: configured ? 'LIVE_CLOUD_API' : 'SANDBOX_DISPATCH_AND_WA_ME',
    webhookPath: '/api/webhooks/whatsapp',
    verifyTokenConfigured: Boolean(process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN),
  };
}

export async function dispatchWhatsAppCloudMessage({ toPhone, bodyText }) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const cleanDigits = String(toPhone || '').replace(/[^0-9]/g, '');

  if (!accessToken || !phoneNumberId) {
    return {
      mode: 'SANDBOX_SIMULATED',
      deliveryStatus: 'DELIVERED_SANDBOX',
      externalMessageId: `wamid.SANDBOX.${Date.now()}`,
      waUrl: `https://wa.me/${cleanDigits}?text=${encodeURIComponent(bodyText)}`,
    };
  }

  const endpoint = `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: cleanDigits,
      type: 'text',
      text: { preview_url: false, body: bodyText },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `WhatsApp Cloud API error (${res.status})`);
  }

  return {
    mode: 'LIVE_CLOUD_API',
    deliveryStatus: 'DELIVERED_META_CLOUD',
    externalMessageId: data?.messages?.[0]?.id || `wamid.LIVE.${Date.now()}`,
    waUrl: `https://wa.me/${cleanDigits}?text=${encodeURIComponent(bodyText)}`,
  };
}

// Parses natural inbound South African resident WhatsApp messages, e.g.:
// "POTHOLE Ward 14 Moshoeshoe St near clinic"
// "WATER Ward 18 Bapedi St burst pipe"
// "CONFIRM WO-2026-1006 looks great"
// "DISPUTE WO-2026-1007 still leaking"
export function parseInboundResidentWhatsApp(text = '') {
  const trimmed = String(text || '').trim();
  const upper = trimmed.toUpperCase();

  // Check for Crowd-QA verification replies
  const woMatch = /(WO-\d{4}-\d{4})/i.exec(trimmed);
  if (woMatch && (upper.includes('CONFIRM') || upper.includes('FIXED') || upper.includes('YES'))) {
    return {
      intent: 'CROWD_QA_CONFIRM',
      workOrderId: woMatch[1].toUpperCase(),
      comment: trimmed,
    };
  }
  if (woMatch && (upper.includes('DISPUTE') || upper.includes('BROKEN') || upper.includes('NO') || upper.includes('BAD'))) {
    return {
      intent: 'CROWD_QA_DISPUTE',
      workOrderId: woMatch[1].toUpperCase(),
      comment: trimmed,
    };
  }

  // Otherwise parse as new fault report
  let category = 'POTHOLE';
  if (/(WATER|PIPE|LEAK|BURST|TAP|SEWER)/i.test(trimmed)) category = 'WATER_LEAK';
  else if (/(LIGHT|LAMP|DARK|ELECTRIC|POLE|ESKOM)/i.test(trimmed)) category = 'STREETLIGHT';

  const wardMatch = /WARD\s*(\d{1,3})/i.exec(trimmed);
  const wardNumber = wardMatch ? Number(wardMatch[1]) : 18;

  const cleanedStreet = trimmed
    .replace(/(POTHOLE|WATER|LEAK|BURST|STREETLIGHT|LIGHT)/gi, '')
    .replace(/WARD\s*\d{1,3}/gi, '')
    .trim();

  return {
    intent: 'REPORT_FAULT',
    category,
    wardNumber,
    streetAddress: cleanedStreet || `Ward ${wardNumber} Reported Location`,
    description: `Inbound WhatsApp Bot Report: "${trimmed}"`,
  };
}
