/**
 * Party Status Tracker v3.0
 *
 * Cách hoạt động:
 * - Hook vào ST event MESSAGE_RECEIVED / MESSAGE_UPDATED để lấy raw text
 * - Parse <status> blocks từ raw text (trước khi ST render markdown)
 * - Inject HTML tracker widget vào DOM sau khi message được render
 * - Không bao giờ parse từ innerHTML đã render
 */

import { eventSource, event_types, getContext } from '../../../../../../script.js';

// ─── Cache: lưu raw text per message index ───────────────────────────────────
const rawTextCache = new Map(); // messageIndex -> rawText

// ─── REGEX parse 1 <status> block ────────────────────────────────────────────
const STATUS_REGEX = /<status>\s*Name:\s*(.+?)\s+Day:\s*(.+?)\s+Time:\s*(.+?)\s+Weather:\s*(.+?)\s+Temp:\s*(.+?)\s+Location:\s*(.+?)\s+State:\s*(.+?)\s+[—\-]\s*(.+?)\s+Thoughts:\s*(.+?)\s+Affection:\s*(-?\d+|N\/A)\s+Lust:\s*(\d+|N\/A)\s+Credits:\s*(.+?)\s+Skills:\s*(.+?)\s+Items:\s*(.+?)\s+\[Barrage\|([^\]]+)\]\s*<\/status>/gs;

// ─── Parse tất cả <status> từ raw text ───────────────────────────────────────
function parseStatuses(rawText) {
    if (!rawText || !rawText.includes('<status>')) return [];
    const results = [];
    STATUS_REGEX.lastIndex = 0;
    let match;
    while ((match = STATUS_REGEX.exec(rawText)) !== null) {
        results.push({
            name:        match[1].trim(),
            day:         match[2].trim(),
            time:        match[3].trim(),
            weather:     match[4].trim(),
            temp:        match[5].trim(),
            location:    match[6].trim(),
            state:       match[7].trim(),
            stateReason: match[8].trim(),
            thoughts:    match[9].trim(),
            affection:   match[10].trim(),
            lust:        match[11].trim(),
            credits:     match[12].trim(),
            skills:      match[13].trim(),
            items:       match[14].trim(),
            barrage:     match[15].split('|').map(s => s.trim()).filter(s => s && s !== '—'),
        });
    }
    return results;
}

// ─── Color helpers ────────────────────────────────────────────────────────────
function affColor(v) {
    if (v >= 76)  return 'linear-gradient(90deg,#f48fb1,#f06292)';
    if (v >= 46)  return 'linear-gradient(90deg,#f8bbd0,#f48fb1)';
    if (v >= 16)  return 'linear-gradient(90deg,#ffe082,#ffd54f)';
    if (v >= 1)   return 'linear-gradient(90deg,#81d4fa,#4fc3f7)';
    if (v >= -15) return 'linear-gradient(90deg,#b39ddb,#9575cd)';
    if (v >= -30) return 'linear-gradient(90deg,#9575cd,#7e57c2)';
    if (v >= -45) return 'linear-gradient(90deg,#7e57c2,#673ab7)';
    if (v >= -60) return 'linear-gradient(90deg,#673ab7,#5e35b1)';
    if (v >= -75) return 'linear-gradient(90deg,#5e35b1,#512da8)';
    if (v >= -90) return 'linear-gradient(90deg,#512da8,#4527a0)';
    return 'linear-gradient(90deg,#4527a0,#311b92)';
}
function lustColor(v) {
    if (v >= 80) return 'linear-gradient(90deg,#d81b60,#c2185b)';
    if (v >= 60) return 'linear-gradient(90deg,#ec407a,#d81b60)';
    if (v >= 40) return 'linear-gradient(90deg,#f48fb1,#ec407a)';
    if (v >= 20) return 'linear-gradient(90deg,#f8bbd0,#f48fb1)';
    return 'linear-gradient(90deg,#fce4ec,#f8bbd0)';
}

// ─── HTML builders ────────────────────────────────────────────────────────────
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

function buildAffBar(raw) {
    const val = parseInt(raw);
    const isNA = isNaN(val);
    const txt = isNA ? 'N/A' : raw;
    let fillStyle = '';
    if (!isNA) {
        const left  = val >= 0 ? 50 : 50 - (Math.abs(val) / 100) * 50;
        const width = (Math.min(Math.abs(val), 100) / 100) * 50;
        fillStyle = `left:${left}%;width:${width}%;background:${affColor(val)};`;
    }
    return `
    <div class="pst-meter">
        <div class="pst-meter-head">
            <span class="pst-mlabel">💖 Affection</span>
            <span class="pst-mval pst-aff">${txt}</span>
        </div>
        <div class="pst-scale"><span>-100</span><span>0</span><span>+100</span></div>
        <div class="pst-bar-wrap">
            <div class="pst-track"><div class="pst-tneg"></div><div class="pst-tpos"></div></div>
            <div class="pst-midline"></div>
            ${!isNA ? `<div class="pst-fill" style="${fillStyle}"></div>` : ''}
            <div class="pst-bartxt">${txt}</div>
        </div>
    </div>`;
}

function buildLustBar(raw) {
    const val = parseInt(raw);
    const isNA = isNaN(val);
    const txt = isNA ? 'N/A' : raw;
    let fillStyle = '';
    if (!isNA) {
        fillStyle = `left:0;width:${Math.min(Math.max(val,0),100)}%;background:${lustColor(val)};`;
    }
    return `
    <div class="pst-meter pst-lust-meter">
        <div class="pst-meter-head">
            <span class="pst-mlabel">🔥 Lust</span>
            <span class="pst-mval pst-lust">${txt}</span>
        </div>
        <div class="pst-scale"><span>0</span><span>50</span><span>100</span></div>
        <div class="pst-bar-wrap pst-lust-wrap">
            ${!isNA ? `<div class="pst-fill" style="${fillStyle}"></div>` : ''}
            <div class="pst-bartxt">${txt}</div>
        </div>
    </div>`;
}

function buildCharContent(char) {
    return `
    <div class="pst-info-grid">
        <div class="pst-info-item">
            <span class="pst-iico">📅</span>
            <div><div class="pst-ilabel">Day</div><div class="pst-ival">${esc(char.day)}</div></div>
        </div>
        <div class="pst-info-item">
            <span class="pst-iico">🕐</span>
            <div><div class="pst-ilabel">Time</div><div class="pst-ival">${esc(char.time)}</div></div>
        </div>
        <div class="pst-info-item">
            <span class="pst-iico">🌤️</span>
            <div><div class="pst-ilabel">Weather</div><div class="pst-ival">${esc(char.weather)} · ${esc(char.temp)}</div></div>
        </div>
        <div class="pst-info-item">
            <span class="pst-iico">📍</span>
            <div><div class="pst-ilabel">Location</div><div class="pst-ival">${esc(char.location)}</div></div>
        </div>
    </div>
    <div class="pst-state-card">
        <div class="pst-stitle">💭 Emotional State</div>
        <div class="pst-emotion">${esc(char.state)}</div>
        <div class="pst-reason">→ ${esc(char.stateReason)}</div>
    </div>
    <div class="pst-thought-card">
        <div class="pst-stitle">💬 Inner Thoughts</div>
        <div class="pst-thought">"${esc(char.thoughts)}"</div>
    </div>
    <div class="pst-meters-wrap">
        ${buildAffBar(char.affection)}
        ${buildLustBar(char.lust)}
    </div>`;
}

function buildCommentsContent(barrage) {
    if (!barrage || barrage.length === 0) {
        return '<div class="pst-no-comments">Chưa có bình luận nào...</div>';
    }
    const colors = ['#81d4fa','#f8bbd0','#ce93d8','#fff59d','#b3e5fc','#ffccbc','#c5e1a5','#e1bee7'];
    const items = barrage.map((slot, i) => {
        const color = colors[i % colors.length];
        const colonIdx = slot.search(/[：:]/);
        let inner = '';
        if (colonIdx > -1) {
            const author = esc(slot.slice(0, colonIdx).trim());
            const text   = esc(slot.slice(colonIdx + 1).trim());
            inner = `<span class="pst-cauthor">${author}：</span>${text}`;
        } else {
            inner = esc(slot);
        }
        return `<div class="pst-comment" style="border-left-color:${color};animation-delay:${i*0.055}s">${inner}</div>`;
    }).join('');
    return `<div class="pst-comment-list">${items}</div>`;
}

function buildTracker(chars) {
    if (!chars || chars.length === 0) return '';

    const charTabs = chars.map((c, i) =>
        `<button class="pst-tab${i===0?' pst-tab-on':''}" data-tab="char-${i}">${esc(c.name)}</button>`
    ).join('');
    const commentTab = `<button class="pst-tab" data-tab="comments">💬 Comments</button>`;

    const charPanels = chars.map((c, i) =>
        `<div class="pst-panel${i===0?' pst-panel-on':''}" data-panel="char-${i}">${buildCharContent(c)}</div>`
    ).join('');

    const commentPanel = `<div class="pst-panel" data-panel="comments">${buildCommentsContent(chars[0].barrage)}</div>`;

    return `
    <div class="pst-tracker">
        <div class="pst-tabs">${charTabs}${commentTab}</div>
        <div class="pst-panels">${charPanels}${commentPanel}</div>
    </div>`;
}

function attachTabEvents(trackerEl) {
    trackerEl.querySelectorAll('.pst-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            const key = btn.getAttribute('data-tab');
            trackerEl.querySelectorAll('.pst-tab').forEach(b => b.classList.remove('pst-tab-on'));
            trackerEl.querySelectorAll('.pst-panel').forEach(p => p.classList.remove('pst-panel-on'));
            btn.classList.add('pst-tab-on');
            trackerEl.querySelector(`.pst-panel[data-panel="${key}"]`).classList.add('pst-panel-on');
        });
    });
}

// ─── Inject widget vào DOM cho 1 message ─────────────────────────────────────
function injectWidget(mesDiv, chars) {
    // Remove widget cũ nếu có (trường hợp re-render)
    const old = mesDiv.querySelector('.pst-wrapper');
    if (old) old.remove();

    const mesText = mesDiv.querySelector('.mes_text');
    if (!mesText) return;

    const wrapper = document.createElement('div');
    wrapper.className = 'pst-wrapper';
    wrapper.innerHTML = buildTracker(chars);
    attachTabEvents(wrapper.querySelector('.pst-tracker'));
    mesText.appendChild(wrapper);
}

// ─── Lấy raw text của message từ ST context ──────────────────────────────────
function getRawText(messageIndex) {
    try {
        const context = getContext();
        const chat = context?.chat;
        if (!chat || messageIndex < 0 || messageIndex >= chat.length) return null;
        return chat[messageIndex]?.mes || null;
    } catch (e) {
        return null;
    }
}

// ─── Tìm DOM element của message theo index ──────────────────────────────────
function getMesDiv(messageIndex) {
    // ST render message với attribute `mesid`
    return document.querySelector(`#chat .mes[mesid="${messageIndex}"]`);
}

// ─── Xử lý 1 message theo index ──────────────────────────────────────────────
function processMessageByIndex(messageIndex) {
    const rawText = getRawText(messageIndex);
    if (!rawText) return;

    // Chỉ process AI messages
    try {
        const context = getContext();
        const msg = context?.chat?.[messageIndex];
        if (!msg || msg.is_user || msg.is_system) return;
    } catch (e) { return; }

    const chars = parseStatuses(rawText);
    if (chars.length === 0) return;

    // Cache lại để dùng khi re-render
    rawTextCache.set(messageIndex, rawText);

    // Đợi DOM render xong rồi inject
    setTimeout(() => {
        const mesDiv = getMesDiv(messageIndex);
        if (mesDiv) {
            injectWidget(mesDiv, chars);
        }
    }, 50);
}

// ─── Scan toàn bộ chat history khi load ──────────────────────────────────────
function processAllMessages() {
    try {
        const context = getContext();
        const chat = context?.chat;
        if (!chat) return;
        chat.forEach((msg, i) => {
            if (!msg.is_user && !msg.is_system) {
                processMessageByIndex(i);
            }
        });
    } catch (e) {
        // Fallback: scan DOM với MutationObserver nếu getContext fail
        console.warn('[PartyStatusTracker] getContext failed, falling back to DOM scan');
    }
}

// ─── Fallback: MutationObserver cho trường hợp event không fire ──────────────
// Đây là backup, primary vẫn là ST events
function setupFallbackObserver() {
    const chat = document.getElementById('chat');
    if (!chat) return;

    new MutationObserver(mutations => {
        for (const m of mutations) {
            for (const node of m.addedNodes) {
                if (node.nodeType !== 1) continue;
                const mes = node.classList?.contains('mes') ? node : null;
                if (mes && mes.getAttribute('is_user') !== 'true') {
                    const mesid = parseInt(mes.getAttribute('mesid'));
                    if (!isNaN(mesid)) {
                        // Check cache trước
                        const cached = rawTextCache.get(mesid);
                        if (cached) {
                            const chars = parseStatuses(cached);
                            if (chars.length > 0) injectWidget(mes, chars);
                        }
                    }
                }
            }
        }
    }).observe(chat, { childList: true, subtree: false });
}

// ─── Init ─────────────────────────────────────────────────────────────────────
function init() {
    // 1. Hook vào ST events - đây là cách chính xác nhất
    //    EVENT_TYPES: MESSAGE_RECEIVED, MESSAGE_UPDATED, CHAT_CHANGED
    eventSource.on(event_types.MESSAGE_RECEIVED, (messageIndex) => {
        processMessageByIndex(messageIndex);
    });

    eventSource.on(event_types.MESSAGE_UPDATED, (messageIndex) => {
        // Invalidate cache khi message bị edit
        rawTextCache.delete(messageIndex);
        processMessageByIndex(messageIndex);
    });

    eventSource.on(event_types.CHAT_CHANGED, () => {
        // Clear cache khi đổi chat
        rawTextCache.clear();
        setTimeout(processAllMessages, 300);
    });

    // Streaming: message đang được gen, update theo chunks
    eventSource.on(event_types.STREAM_TOKEN_RECEIVED, () => {
        // Không làm gì trong lúc streaming để tránh re-render liên tục
    });

    // Khi generation xong hoàn toàn
    eventSource.on(event_types.GENERATION_ENDED, () => {
        setTimeout(processAllMessages, 100);
    });

    // 2. Scan messages hiện có (load lại chat cũ)
    setTimeout(processAllMessages, 500);

    // 3. Fallback observer
    setupFallbackObserver();

    console.log('[PartyStatusTracker] v3.0 loaded ✓');
}

// Chờ ST load xong
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(init, 500));
} else {
    setTimeout(init, 500);
}
