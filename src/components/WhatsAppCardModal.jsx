import React, { useState } from 'react';
import { X, MessageCircle, Send, Download, CheckCircle2, ExternalLink } from 'lucide-react';
import { api, formatZar, formatDateTime } from '../api.js';

export default function WhatsAppCardModal({ item, onClose, onSent }) {
  const [sending, setSending] = useState(false);
  const [waLink, setWaLink] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  if (!item) return null;

  const phone = item.recipient_phone || item.councillor_whatsapp || '+27824112201';
  const recipientName = item.recipient_name || item.councillor_name || `Ward ${item.ward_number} Councillor`;
  const workOrderId = item.work_order_id || item.id;
  const certNo = item.certificate_number || 'CERT-ISSUED';

  const messageText =
    item.message_body ||
    [
      `*BATHO PELE INFRATRACK — VERIFIED REPAIR PROOF*`,
      `✅ *Job Closed & GPS-Verified* (${workOrderId})`,
      `🏛️ *Entity:* ${item.client_entity}`,
      `📍 *Ward ${item.ward_number}:* ${item.street_address}`,
      `🛠️ *Work:* ${item.title}`,
      `📡 *GPS Proof:* Before ${item.before_distance_m ?? 0}m | After ${item.after_distance_m ?? 0}m (≤20m lock ✓)`,
      `⏱️ *On-Site Duration:* ${item.repair_duration_min ?? 0} mins (Live In-App Camera ✓)`,
      `📜 *Certificate:* ${certNo} (${formatZar(item.claimed_cost_zar || item.estimated_cost_zar)})`,
      ``,
      `Ready to share with Ward ${item.ward_number} residents as verified proof of service delivery.`,
    ].join('\n');

  const directWaHref =
    waLink || `https://wa.me/${String(phone).replace(/[^0-9]/g, '')}?text=${encodeURIComponent(messageText)}`;

  const handleDispatchLog = async () => {
    setSending(true);
    setStatusMsg('');
    try {
      const res = await api.sendWhatsAppProof(workOrderId, {
        recipient_name: recipientName,
        recipient_phone: phone,
      });
      setWaLink(res.wa_url);
      setStatusMsg(`Logged & dispatched verified proof card to ${recipientName} (${phone}).`);
      onSent?.();
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setSending(false);
    }
  };

  // Generates a single crisp shareable PNG Before/After Proof Card ready to drop into WhatsApp groups!
  const handleDownloadProofCardPng = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 760;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1080, 760);

    // SA flag top ribbon
    ctx.fillStyle = '#007749';
    ctx.fillRect(0, 0, 360, 10);
    ctx.fillStyle = '#FFB81C';
    ctx.fillRect(360, 0, 180, 10);
    ctx.fillStyle = '#DE3831';
    ctx.fillRect(540, 0, 270, 10);
    ctx.fillStyle = '#002395';
    ctx.fillRect(810, 0, 270, 10);

    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('BATHO PELE INFRATRACK  •  VERIFIED SERVICE DELIVERY PROOF', 36, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(String(item.title || workOrderId).slice(0, 56), 36, 94);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '18px monospace';
    ctx.fillText(
      `WARD ${item.ward_number}  |  ${item.street_address}  |  ${certNo}  |  GPS ≤20m VERIFIED`,
      36,
      128
    );

    const loadImage = (src) =>
      new Promise((resolve) => {
        if (!src) return resolve(null);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    const [beforeImg, afterImg] = await Promise.all([
      loadImage(item.before_photo_url),
      loadImage(item.after_photo_url),
    ]);

    if (beforeImg) ctx.drawImage(beforeImg, 36, 156, 492, 340);
    if (afterImg) ctx.drawImage(afterImg, 552, 156, 492, 340);

    // Labels under photos
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(36, 506, 492, 40);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`BEFORE REPAIR  •  GPS ${item.before_distance_m ?? 0}m FROM PIN`, 54, 533);

    ctx.fillStyle = '#10b981';
    ctx.fillRect(552, 506, 492, 40);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(`AFTER REPAIR (FIXED)  •  GPS ${item.after_distance_m ?? 0}m FROM PIN`, 570, 533);

    // Footer bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(36, 574, 1008, 146);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`Verified for ${recipientName} (${item.client_entity})`, 60, 618);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px monospace';
    ctx.fillText(
      `Work Order: ${workOrderId}   |   On-Site Repair Time: ${item.repair_duration_min ?? 0} mins   |   Live Camera Lock ✓`,
      60,
      656
    );
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`MFMA Completion Certificate: ${certNo}  •  Gallery Uploads Blocked`, 60, 694);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `WhatsApp_Proof_Ward${item.ward_number}_${workOrderId}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto">
        {/* WhatsApp Green Header */}
        <div className="px-5 py-4 bg-[#075E54] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#25D366] text-slate-950 flex items-center justify-center">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold">Ward Councillor WhatsApp Verified Proof Card</h3>
              <p className="text-[11px] text-emerald-100">
                Recipient: {recipientName} ({phone}) • Ward {item.ward_number}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Simulated WhatsApp Chat Bubble Preview */}
        <div className="p-5 bg-[#ECE5DD] space-y-4">
          <div className="bg-[#DCF8C6] rounded-2xl rounded-tr-sm p-3.5 shadow-sm border border-emerald-200 max-w-xl ml-auto space-y-3">
            {/* Before & After Shareable Image Strip */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg overflow-hidden border border-emerald-300 bg-slate-900">
                <img
                  src={item.before_photo_url}
                  alt="Before repair"
                  className="w-full aspect-[16/10] object-cover"
                />
                <div className="bg-amber-500 text-slate-950 text-[10px] font-extrabold text-center py-0.5">
                  BEFORE ({item.before_distance_m ?? 0}m)
                </div>
              </div>
              <div className="rounded-lg overflow-hidden border border-emerald-300 bg-slate-900">
                <img
                  src={item.after_photo_url}
                  alt="After repair"
                  className="w-full aspect-[16/10] object-cover"
                />
                <div className="bg-emerald-600 text-white text-[10px] font-extrabold text-center py-0.5">
                  AFTER — FIXED ({item.after_distance_m ?? 0}m)
                </div>
              </div>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed">
              {messageText}
            </pre>

            <div className="text-right text-[10px] text-emerald-800 font-medium">
              {item.sent_at ? `Auto-delivered ${formatDateTime(item.sent_at)} ✓✓` : 'Ready to dispatch ✓✓'}
            </div>
          </div>

          {statusMsg && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="px-5 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleDownloadProofCardPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Shareable PNG Card
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={sending}
              onClick={handleDispatchLog}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? 'Sending...' : 'Auto-Send to Councillor'}
            </button>
            <a
              href={directWaHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 text-xs font-extrabold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
