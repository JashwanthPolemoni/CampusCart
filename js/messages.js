/* =========================================================
   CAMPUSCART - REAL PEER-TO-PEER DATABASE CHAT
   Supports: send, edit, delete message, delete conversation
   ========================================================= */

let activeThreadId = null;
let currentPollInterval = null;
let lastRenderedMessageCount = 0;
let _currentThread = null; // cache the full thread for edit/delete ops

document.addEventListener("DOMContentLoaded", async function () {
    const user = window.CampusCart.getUser();
    if (!user.isLoggedIn || !user.email) {
        window.CampusCart.showToast("Please log in to access messages.", "info");
        const currentUrl = encodeURIComponent(window.location.href);
        setTimeout(() => { window.location.href = `login.html?redirect=${currentUrl}`; }, 1200);
        return;
    }

    const badge = document.getElementById("currentUserBadge");
    if (badge) {
        badge.textContent = `Signed in as ${user.name || user.email} (${user.email})`;
    }

    const params = new URLSearchParams(window.location.search);
    activeThreadId = params.get("threadId");

    await renderThreads();

    if (activeThreadId) {
        await selectThread(activeThreadId);
    }

    initNewChatModal();
    startPolling();

    // Close any open message-action menus when clicking elsewhere
    document.addEventListener("click", function (e) {
        if (!e.target.closest(".msg-action-btn") && !e.target.closest(".msg-action-menu")) {
            document.querySelectorAll(".msg-action-menu.open").forEach(m => m.classList.remove("open"));
            document.querySelectorAll(".msg-action-btn.menu-open").forEach(b => b.classList.remove("menu-open"));
        }
    });
});

// ─── POLLING ─────────────────────────────────────────────────────────────────

function startPolling() {
    if (currentPollInterval) clearInterval(currentPollInterval);

    currentPollInterval = setInterval(async () => {
        if (document.hidden) return;
        if (!activeThreadId) return;

        // Don't poll while user is editing a message or has options menu open
        if (document.querySelector(".msg-edit-input") || document.querySelector(".msg-action-menu.open")) return;

        try {
            const res = await fetch(`/api/messages/thread/${activeThreadId}`);
            if (!res.ok) return;
            const data = await res.json();
            if (data.success && data.thread) {
                const msgs = data.thread.messages || [];
                if (msgs.length !== lastRenderedMessageCount) {
                    _currentThread = data.thread;
                    renderMessages(data.thread);
                    await renderThreads(false);
                }
            }
        } catch (e) { }
    }, 3500);
}

// ─── THREAD LIST ──────────────────────────────────────────────────────────────

async function renderThreads(autoSelectFirst = true) {
    const list = document.getElementById("threadsList");
    if (!list) return;

    const threads = await window.CampusCart.fetchMessages();

    if (!threads || threads.length === 0) {
        list.innerHTML = `
            <div style="padding: 32px 20px; text-align: center; color: var(--text-muted); font-size: 0.9rem;">
                <p style="margin-bottom: 12px;">No conversations yet.</p>
                <button type="button" class="btn btn-primary btn-sm" onclick="openNewChatModal()">
                    Start a New Chat
                </button>
            </div>
        `;
        return;
    }

    if (!activeThreadId && autoSelectFirst && threads.length > 0) {
        activeThreadId = threads[0].threadId;
    }

    _cachedMessagesThreads = threads || [];
    filterMessagesThreads("");

    const sideSearch = document.getElementById("sideSearchInput");
    if (sideSearch) {
        sideSearch.oninput = () => filterMessagesThreads(sideSearch.value.trim());
    }
}

let _cachedMessagesThreads = [];

function filterMessagesThreads(query) {
    const list = document.getElementById("threadsList");
    if (!list) return;

    const user = window.CampusCart.getUser();
    const currentUserEmail = (user.email || '').toLowerCase();
    const threads = _cachedMessagesThreads || [];

    const filtered = threads.filter(t => {
        if (!query) return true;
        const q = query.toLowerCase();
        const other = getOtherParticipant(t, currentUserEmail);
        return (other.name || '').toLowerCase().includes(q) ||
            (other.email || '').toLowerCase().includes(q) ||
            (t.productName || '').toLowerCase().includes(q);
    });

    if (filtered.length === 0) {
        list.innerHTML = `<div style="padding: 30px 16px; text-align: center; color: #667781; font-size: 0.85rem;">No chats matching "${escapeHTML(query)}"</div>`;
        return;
    }

    list.innerHTML = "";
    filtered.forEach(t => {
        const item = document.createElement("div");
        item.className = `thread-item ${t.threadId === activeThreadId ? 'active' : ''}`;
        item.onclick = () => selectThread(t.threadId);

        const other = getOtherParticipant(t, currentUserEmail);
        const name = other.name || 'Campus Student';
        const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

        const productTag = t.productName && t.productName !== 'Direct Conversation'
            ? `<span style="font-size: 0.7rem; background: var(--primary-light); padding: 2px 6px; border-radius: 4px; color: var(--primary); margin-left: 6px; font-weight: 600;">${escapeHTML(t.productName)}</span>`
            : '';

        item.innerHTML = `
            <div class="wa-avatar" style="width: 42px; height: 42px; font-size: 0.95rem; background: #00A884; flex-shrink: 0;">
                ${initials}
            </div>
            <div style="flex: 1; min-width: 0;">
                <div style="font-weight: 600; display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: #111b21; font-size: 0.94rem;">${escapeHTML(name)}</span>
                    <small style="color: #667781; font-size: 0.75rem;">${t.productPrice > 0 ? `₹${t.productPrice}` : ''}</small>
                </div>
                <div style="display: flex; align-items: center; margin-top: 2px; flex-wrap: wrap; gap: 4px;">
                    <span style="font-size: 0.74rem; color: #008069;">${escapeHTML(other.email)}</span>
                    ${productTag}
                </div>
                <div style="font-size: 0.81rem; color: #667781; margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                    ${escapeHTML(t.lastMessage || 'No messages yet')}
                </div>
            </div>
        `;
        list.appendChild(item);
    });
}

function getOtherParticipant(thread, currentUserEmail) {
    if (thread.participantDetails && thread.participantDetails.length > 0) {
        const other = thread.participantDetails.find(p => (p.email || '').toLowerCase() !== currentUserEmail);
        if (other) return { name: other.name || 'Campus Student', email: other.email };
    }

    if ((thread.sellerEmail || '').toLowerCase() === currentUserEmail) {
        return { name: thread.buyerName || 'Buyer', email: thread.buyerEmail || '' };
    } else {
        return { name: thread.sellerName || 'Seller', email: thread.sellerEmail || '' };
    }
}

// ─── SELECT / RENDER THREAD ───────────────────────────────────────────────────

async function selectThread(threadId) {
    activeThreadId = threadId;
    const user = window.CampusCart.getUser();
    const currentUserEmail = (user.email || '').toLowerCase();

    try {
        const res = await fetch(`/api/messages/thread/${threadId}`);
        const data = await res.json();
        if (!data.success || !data.thread) return;

        const thread = data.thread;
        _currentThread = thread;
        const other = getOtherParticipant(thread, currentUserEmail);
        const name = other.name || 'Student';
        const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

        const titleEl   = document.getElementById("chatItemTitle");
        const sellerEl  = document.getElementById("chatSellerName");
        const priceEl   = document.getElementById("chatProductPrice");
        const badgeEl   = document.getElementById("chatProductBadge");
        const avatarEl  = document.getElementById("mainHeaderAvatar");

        if (titleEl)  titleEl.textContent = name;
        if (sellerEl) sellerEl.textContent = other.email ? `${other.email}` : 'Campus Student';
        if (avatarEl) avatarEl.textContent = initials;

        if (thread.productName && thread.productName !== 'Direct Conversation') {
            if (badgeEl) {
                badgeEl.style.display = "inline-block";
                badgeEl.textContent = thread.productName;
            }
            if (priceEl && thread.productPrice > 0) {
                priceEl.textContent = `₹${thread.productPrice}`;
            } else if (priceEl) {
                priceEl.textContent = '';
            }
        } else {
            if (badgeEl) badgeEl.style.display = "none";
            if (priceEl) priceEl.textContent = '';
        }

        // Show "Delete Chat" button in the header
        renderDeleteChatBtn(threadId);

        renderMessages(thread);
        renderThreads(false);
    } catch (e) {
        console.error("Error selecting thread:", e);
    }
}

// ─── RENDER MESSAGES (with 3-dot action menu) ────────────────────────────────

function renderMessages(thread) {
    const container = document.getElementById("chatMessages");
    if (!container) return;

    const user = window.CampusCart.getUser();
    const currentUserEmail = (user.email || '').toLowerCase();

    container.innerHTML = "";
    lastRenderedMessageCount = thread.messages ? thread.messages.length : 0;

    if (!thread.messages || thread.messages.length === 0) {
        container.innerHTML = `<div style="margin: auto; text-align: center; color: #667781;">Say hello to start the conversation!</div>`;
        return;
    }

    thread.messages.forEach(m => {
        const isMine = (m.senderEmail || '').toLowerCase() === currentUserEmail;
        const msgId  = m._id;

        const bubble = document.createElement("div");
        bubble.className = `chat-bubble ${isMine ? 'mine' : 'theirs'}`;
        bubble.dataset.msgId = msgId;
        bubble.style.position = "relative";

        const editedBadge = m.edited
            ? `<span style="font-size:0.6rem; color:#667781; font-style:italic; margin-right:4px;">edited</span>`
            : '';

        bubble.innerHTML = `
            ${!isMine ? `<div style="font-size: 0.72rem; font-weight: 700; color: #008069; margin-bottom: 2px;">${escapeHTML(m.senderName || 'Student')}</div>` : ''}
            <div class="msg-text-content" data-raw-text="${escapeHTML(m.text)}">${escapeHTML(m.text)}</div>
            <div style="font-size: 0.65rem; color: #667781; margin-top: 4px; text-align: right; display: flex; justify-content: flex-end; align-items: center; gap: 4px;">
                ${editedBadge}
                <span>${escapeHTML(m.timestamp || '')}</span>
                ${isMine ? `<span style="color: #53bdeb; font-weight: 700;">✓✓</span>` : ''}
            </div>
            ${isMine ? `
            <button type="button" class="msg-action-btn" title="Message options" onclick="toggleMsgMenu(event, '${msgId}', '${thread.threadId}')">
                ⋯
            </button>
            <div class="msg-action-menu" id="menu-${msgId}">
                <button type="button" onclick="startEditMessage('${msgId}', '${thread.threadId}')">✏️ Edit</button>
                <button type="button" class="delete-btn" onclick="confirmDeleteMessage('${msgId}', '${thread.threadId}')">🗑 Delete</button>
            </div>
            ` : ''}
        `;

        // Right-click support on laptop/desktop to quickly open menu
        if (isMine) {
            bubble.oncontextmenu = (e) => {
                e.preventDefault();
                toggleMsgMenu(e, msgId, thread.threadId);
            };
        }

        container.appendChild(bubble);
    });

    container.scrollTop = container.scrollHeight;
}

// ─── 3-DOT MENU ──────────────────────────────────────────────────────────────

function toggleMsgMenu(e, msgId, threadId) {
    if (e) {
        e.stopPropagation();
        e.preventDefault();
    }
    const menu = document.getElementById(`menu-${msgId}`);
    const isOpen = menu && menu.classList.contains("open");

    // Close all other menus first
    document.querySelectorAll(".msg-action-menu.open").forEach(m => {
        m.classList.remove("open");
    });
    document.querySelectorAll(".msg-action-btn.menu-open").forEach(b => {
        b.classList.remove("menu-open");
    });

    if (menu && !isOpen) {
        menu.classList.add("open");
        const bubble = menu.closest(".chat-bubble");
        const btn = bubble ? bubble.querySelector(".msg-action-btn") : null;
        if (btn) btn.classList.add("menu-open");
    }
}

// ─── EDIT MESSAGE ─────────────────────────────────────────────────────────────

function startEditMessage(msgId, threadId) {
    // Close the action menu
    const menu = document.getElementById(`menu-${msgId}`);
    if (menu) menu.classList.remove("open");

    const bubble = document.querySelector(`.chat-bubble[data-msg-id="${msgId}"]`);
    if (!bubble) return;

    // Avoid duplicate edit inputs
    if (bubble.querySelector(".msg-edit-wrapper")) return;

    const textEl = bubble.querySelector(".msg-text-content");
    if (!textEl) return;

    const originalText = textEl.dataset.rawText || textEl.textContent;

    // Replace text with inline editor
    textEl.style.display = "none";

    const editWrapper = document.createElement("div");
    editWrapper.className = "msg-edit-wrapper";
    editWrapper.innerHTML = `
        <textarea class="msg-edit-input" rows="2">${escapeHTML(originalText)}</textarea>
        <div class="msg-edit-actions">
            <button type="button" class="btn btn-sm" style="background:#e0e0e0;color:#333;padding:4px 10px;font-size:0.78rem;" onclick="cancelEditMessage('${msgId}')">Cancel</button>
            <button type="button" class="btn btn-primary btn-sm" style="padding:4px 12px;font-size:0.78rem;" onclick="saveEditMessage('${msgId}', '${threadId}')">Save</button>
        </div>
    `;
    bubble.insertBefore(editWrapper, textEl.nextSibling);

    const textarea = editWrapper.querySelector(".msg-edit-input");
    if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        // Allow Enter (without Shift) or Ctrl+Enter to save, Escape to cancel
        textarea.addEventListener("keydown", function (e) {
            if (e.key === "Escape") cancelEditMessage(msgId);
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                saveEditMessage(msgId, threadId);
            }
        });
    }
}

function cancelEditMessage(msgId) {
    const bubble = document.querySelector(`.chat-bubble[data-msg-id="${msgId}"]`);
    if (!bubble) return;

    const textEl = bubble.querySelector(".msg-text-content");
    const wrapper = bubble.querySelector(".msg-edit-wrapper");
    if (textEl) textEl.style.display = "";
    if (wrapper) wrapper.remove();
}

async function saveEditMessage(msgId, threadId) {
    const bubble = document.querySelector(`.chat-bubble[data-msg-id="${msgId}"]`);
    if (!bubble) return;

    const textarea = bubble.querySelector(".msg-edit-input");
    if (!textarea) return;

    const newText = textarea.value.trim();
    if (!newText) {
        window.CampusCart.showToast("Message cannot be empty.", "error");
        return;
    }

    const saveBtn = bubble.querySelector(".msg-edit-actions .btn-primary");
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "Saving…"; }

    const user = window.CampusCart.getUser();
    try {
        const res = await fetch(`/api/messages/thread/${threadId}/message/${msgId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ senderEmail: (user.email || '').toLowerCase(), newText })
        });
        const data = await res.json();

        if (data.success && data.thread) {
            _currentThread = data.thread;
            renderMessages(data.thread);
            await renderThreads(false);
            window.CampusCart.showToast("Message updated.", "success");
        } else {
            window.CampusCart.showToast(data.error || "Could not edit message.", "error");
            cancelEditMessage(msgId);
        }
    } catch (e) {
        window.CampusCart.showToast("Network error. Please try again.", "error");
        cancelEditMessage(msgId);
    }
}

// ─── DELETE MESSAGE ───────────────────────────────────────────────────────────

function confirmDeleteMessage(msgId, threadId) {
    // Close any open menu
    const menu = document.getElementById(`menu-${msgId}`);
    if (menu) menu.classList.remove("open");

    showConfirmDialog(
        "Delete this message?",
        "This action cannot be undone.",
        () => deleteMessage(msgId, threadId)
    );
}

async function deleteMessage(msgId, threadId) {
    const user = window.CampusCart.getUser();
    try {
        const res = await fetch(`/api/messages/thread/${threadId}/message/${msgId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ senderEmail: (user.email || '').toLowerCase() })
        });
        const data = await res.json();

        if (data.success && data.thread) {
            _currentThread = data.thread;
            renderMessages(data.thread);
            await renderThreads(false);
            window.CampusCart.showToast("Message deleted.", "info");
        } else {
            window.CampusCart.showToast(data.error || "Could not delete message.", "error");
        }
    } catch (e) {
        window.CampusCart.showToast("Network error. Please try again.", "error");
    }
}

// ─── DELETE CHAT (for current user only) ─────────────────────────────────────

function renderDeleteChatBtn(threadId) {
    const header = document.getElementById("chatHeader");
    if (!header) return;

    // Remove any existing delete-chat btn to avoid duplicates
    const existing = header.querySelector(".delete-chat-btn");
    if (existing) existing.remove();

    const btn = document.createElement("button");
    btn.className = "delete-chat-btn btn btn-sm";
    btn.title = "Delete this conversation";
    btn.type = "button";
    btn.style.cssText = "background:transparent;border:1px solid #e53935;color:#e53935;padding:4px 10px;border-radius:6px;font-size:0.78rem;cursor:pointer;";
    btn.textContent = "🗑 Delete Chat";
    btn.onclick = () => confirmDeleteChat(threadId);
    header.appendChild(btn);
}

function confirmDeleteChat(threadId) {
    showConfirmDialog(
        "Delete this conversation?",
        "It will be removed from your chat list. The other person's messages won't be affected.",
        () => deleteChat(threadId)
    );
}

async function deleteChat(threadId) {
    const user = window.CampusCart.getUser();
    try {
        const res = await fetch(`/api/messages/thread/${threadId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: (user.email || '').toLowerCase() })
        });
        const data = await res.json();

        if (data.success) {
            window.CampusCart.showToast("Conversation deleted.", "info");
            activeThreadId = null;
            _currentThread = null;

            // Reset chat panel
            const chatMessages = document.getElementById("chatMessages");
            if (chatMessages) chatMessages.innerHTML = `<div style="margin: auto; text-align: center; color: #667781; max-width: 320px;"><p style="font-size: 0.9rem; color: #54656F;">Select a conversation to start chatting.</p></div>`;

            const titleEl = document.getElementById("chatItemTitle");
            if (titleEl) titleEl.textContent = "Select a chat";

            const btn = document.querySelector(".delete-chat-btn");
            if (btn) btn.remove();

            await renderThreads(false);
        } else {
            window.CampusCart.showToast(data.error || "Could not delete conversation.", "error");
        }
    } catch (e) {
        window.CampusCart.showToast("Network error. Please try again.", "error");
    }
}

// ─── SEND MESSAGE ─────────────────────────────────────────────────────────────

async function sendChatMessage() {
    const input = document.getElementById("messageInput");
    const text = input ? input.value.trim() : "";
    if (!text || !activeThreadId) return;

    input.value = "";
    const result = await window.CampusCart.sendMessage(activeThreadId, text);
    if (result && result.thread) {
        _currentThread = result.thread;
        renderMessages(result.thread);
        renderThreads(false);
    } else {
        window.CampusCart.showToast("Failed to send message. Please try again.", "error");
    }
}

// ─── CONFIRM DIALOG ──────────────────────────────────────────────────────────

function showConfirmDialog(title, body, onConfirm) {
    // Remove any existing dialog
    const existing = document.getElementById("cc-confirm-dialog");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "cc-confirm-dialog";
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;z-index:9999;";

    overlay.innerHTML = `
        <div style="background:#fff;border-radius:14px;padding:28px 24px;max-width:360px;width:90%;box-shadow:0 8px 40px rgba(0,0,0,0.18);text-align:center;">
            <h3 style="margin:0 0 8px;font-size:1.1rem;color:#111b21;">${escapeHTML(title)}</h3>
            <p style="margin:0 0 20px;font-size:0.88rem;color:#667781;line-height:1.5;">${escapeHTML(body)}</p>
            <div style="display:flex;gap:10px;justify-content:center;">
                <button id="cc-confirm-cancel" class="btn btn-sm" style="background:#f0f0f0;color:#333;padding:8px 20px;border-radius:8px;">Cancel</button>
                <button id="cc-confirm-ok" class="btn btn-sm" style="background:#e53935;color:#fff;border:none;padding:8px 20px;border-radius:8px;">Delete</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector("#cc-confirm-cancel").onclick = () => overlay.remove();
    overlay.querySelector("#cc-confirm-ok").onclick = () => {
        overlay.remove();
        onConfirm();
    };
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
}

// ─── NEW CHAT MODAL ───────────────────────────────────────────────────────────

function openNewChatModal() {
    const modal = document.getElementById("newChatModal");
    if (modal) modal.style.display = "flex";
}

function closeNewChatModal() {
    const modal = document.getElementById("newChatModal");
    if (modal) modal.style.display = "none";
}

function initNewChatModal() {
    const openBtn    = document.getElementById("openNewChatBtn");
    const closeBtn   = document.getElementById("closeNewChatBtn");
    const modal      = document.getElementById("newChatModal");
    const searchInput = document.getElementById("userSearchInput");
    const searchBtn  = document.getElementById("searchUsersBtn");
    const directBtn  = document.getElementById("directChatByEmailBtn");

    if (openBtn)  openBtn.onclick  = openNewChatModal;
    if (closeBtn) closeBtn.onclick = closeNewChatModal;

    if (modal) {
        modal.onclick = (e) => { if (e.target === modal) closeNewChatModal(); };
    }

    if (searchBtn && searchInput) {
        searchBtn.onclick = () => performUserSearch(searchInput.value.trim());
        searchInput.onkeypress = (e) => {
            if (e.key === 'Enter') performUserSearch(searchInput.value.trim());
        };
    }

    if (directBtn && searchInput) {
        directBtn.onclick = async () => {
            const email = searchInput.value.trim().toLowerCase();
            if (!email || !email.includes('@')) {
                alert("Please enter a valid student email address.");
                return;
            }
            startChatWithTargetUser(email, email.split('@')[0]);
        };
    }
}

async function performUserSearch(query) {
    const resultsContainer = document.getElementById("searchResultsList");
    if (!resultsContainer) return;

    if (!query || query.length < 2) {
        resultsContainer.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-muted); text-align: center;">Type at least 2 characters to search students.</p>`;
        return;
    }

    const user = window.CampusCart.getUser();
    resultsContainer.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-muted); text-align: center;">Searching...</p>`;

    try {
        const res = await fetch(`/api/messages/search-users?query=${encodeURIComponent(query)}&currentEmail=${encodeURIComponent(user.email || '')}`);
        const data = await res.json();

        if (data.success && data.users && data.users.length > 0) {
            resultsContainer.innerHTML = "";
            data.users.forEach(u => {
                const item = document.createElement("div");
                item.className = "user-search-result";
                item.innerHTML = `
                    <div>
                        <strong style="color: var(--text-primary);">${escapeHTML(u.name)}</strong>
                        <div style="font-size: 0.8rem; color: var(--primary);">${escapeHTML(u.email)}</div>
                        <div style="font-size: 0.75rem; color: var(--text-muted);">${escapeHTML(u.department || u.college || '')}</div>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm">Chat</button>
                `;
                item.onclick = () => startChatWithTargetUser(u.email, u.name);
                resultsContainer.appendChild(item);
            });
        } else {
            resultsContainer.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-muted); text-align: center;">No registered students found matching "${escapeHTML(query)}". You can still message them using the direct email button below.</p>`;
        }
    } catch (e) {
        resultsContainer.innerHTML = `<p style="font-size: 0.85rem; color: var(--accent-rose); text-align: center;">Error searching users.</p>`;
    }
}

async function startChatWithTargetUser(targetEmail, targetName) {
    const user = window.CampusCart.getUser();
    if (targetEmail.toLowerCase() === (user.email || '').toLowerCase()) {
        alert("You cannot start a chat with yourself.");
        return;
    }

    const result = await window.CampusCart.startDirectChat(targetEmail, targetName);
    if (result && result.success && result.thread) {
        closeNewChatModal();
        activeThreadId = result.thread.threadId;
        await renderThreads(false);
        await selectThread(activeThreadId);
    } else {
        alert(result?.error || "Could not start chat.");
    }
}

// ─── UTILITY ──────────────────────────────────────────────────────────────────

function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
}
