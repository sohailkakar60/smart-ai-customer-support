
"use strict";

// =============================================
// SMART SUPPORT — APPLICATION CONTROLLER
// =============================================

const input = document.getElementById("user-input");
const sendButton = document.getElementById("send-btn");
const chatBox = document.getElementById("chat-box");
const newChatButton = document.getElementById("new-chat-btn");
const historyContainer = document.getElementById("chat-history");
const welcomeSection = document.getElementById("welcome-section");

const searchInput = document.getElementById("search-chats");
const themeButton = document.getElementById("theme-btn");
const themeSelect = document.getElementById("theme-select");
const exportButton = document.getElementById("export-btn");

const settingsButton = document.getElementById("settings-btn");
const settingsModal = document.getElementById("settings-modal");
const closeSettings = document.getElementById("close-settings");
const clearHistoryButton = document.getElementById("clear-history-btn");

const menuButton = document.getElementById("menu-btn");
const closeSidebarButton = document.getElementById("close-sidebar");
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebar-overlay");

const STORAGE_KEY = "smart_support_conversations";
const THEME_KEY = "smart_support_theme";
const BUSINESS_KEY = "smart_support_business";
const businessSelect = document.getElementById("business-select");
const sidebarBusinessName = document.getElementById("sidebar-business-name");
let selectedBusiness = localStorage.getItem(BUSINESS_KEY) || "technova.txt";
let availableBusinesses = [];

let savedChats = [];
let currentChat = null;
let isWaiting = false;


// =============================================
// UTILITIES
// =============================================

function createId() {
    return Date.now().toString(36) +
        Math.random().toString(36).slice(2, 8);
}

function showToast(message) {
    let toast = document.getElementById("app-toast");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "app-toast";
        toast.className = "app-toast";
        document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add("visible");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("visible");
    }, 2400);
}

function saveChatsToStorage() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(savedChats)
        );
    } catch (error) {
        showToast("Unable to save conversations in this browser.");
        console.error(error);
    }
}

function loadChatsFromStorage() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        const parsed = stored ? JSON.parse(stored) : [];

        savedChats = Array.isArray(parsed) ? parsed : [];

        savedChats = savedChats.filter(chat =>
            chat &&
            typeof chat.id === "string" &&
            typeof chat.title === "string" &&
            Array.isArray(chat.messages)
        );

    } catch (error) {
        savedChats = [];
        console.error("Could not load saved chats:", error);
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


// =============================================
// THEME
// =============================================

function setTheme(theme) {

    const dark = theme === "dark";

    document.body.classList.toggle("dark-theme", dark);

    themeButton.textContent = dark ? "☀" : "☾";
    themeSelect.value = dark ? "dark" : "light";

    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
}

function toggleTheme() {

    const dark = document.body.classList.contains("dark-theme");

    setTheme(dark ? "light" : "dark");
}

themeButton.addEventListener("click", toggleTheme);

themeSelect.addEventListener("change", event => {
    setTheme(event.target.value);
});

setTheme(localStorage.getItem(THEME_KEY) || "light");


// =============================================
// SIDEBAR ON MOBILE
// =============================================

function openSidebar() {
    sidebar.classList.add("open");
    sidebarOverlay.classList.add("visible");
}

function closeSidebar() {
    sidebar.classList.remove("open");
    sidebarOverlay.classList.remove("visible");
}

menuButton.addEventListener("click", openSidebar);
closeSidebarButton.addEventListener("click", closeSidebar);
sidebarOverlay.addEventListener("click", closeSidebar);


// =============================================
// WELCOME SCREEN
// =============================================

function showWelcome() {

    chatBox.innerHTML = "";
    chatBox.appendChild(welcomeSection);
}

function hideWelcome() {

    if (welcomeSection.parentElement === chatBox) {
        welcomeSection.remove();
    }
}


// =============================================
// MARKDOWN RENDERING
// =============================================

function formatAIResponse(message) {

    if (
        typeof window.marked === "undefined" ||
        typeof window.DOMPurify === "undefined"
    ) {
        return escapeHTML(message).replace(/\n/g, "<br>");
    }

    const html = window.marked.parse(message, {
        breaks: true,
        gfm: true
    });

    return window.DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true }
    });
}


// =============================================
// DISPLAY MESSAGE
// =============================================

function addMessage(message, sender, options = {}) {

    const messageDiv = document.createElement("div");

    messageDiv.className = `message ${sender}-message`;

    if (options.id) {
        messageDiv.dataset.messageId = options.id;
    }

    if (sender === "ai") {

        const avatar = document.createElement("div");

        avatar.className = "avatar";
        avatar.textContent = "AI";

        messageDiv.appendChild(avatar);
    }

    const body = document.createElement("div");
    body.className = "message-body";

    const content = document.createElement("div");
    content.className = "message-content";

    if (sender === "ai") {
        content.innerHTML = formatAIResponse(message);
    } else {
        content.textContent = message;
    }

    body.appendChild(content);

    if (sender === "ai" && options.actions !== false) {

        const actions = document.createElement("div");
        actions.className = "message-actions";

        actions.innerHTML = `
            <button data-action="copy" title="Copy response">▢ Copy</button>
            <button data-action="regenerate" title="Regenerate response">↻ Retry</button>
            <button data-action="like" title="Helpful response">♡</button>
            <button data-action="dislike" title="Not helpful">♧</button>
        `;

        body.appendChild(actions);
    }

    messageDiv.appendChild(body);
    chatBox.appendChild(messageDiv);

    chatBox.scrollTop = chatBox.scrollHeight;

    return messageDiv;
}


// =============================================
// RENDER CONVERSATION
// =============================================

function renderConversation() {

    chatBox.innerHTML = "";

    if (!currentChat || currentChat.messages.length === 0) {
        showWelcome();
        return;
    }

    currentChat.messages.forEach(message => {

        addMessage(
            message.content,
            message.role === "assistant" ? "ai" : "user",
            {
                id: message.id,
                actions: message.role === "assistant"
            }
        );
    });

    chatBox.scrollTop = chatBox.scrollHeight;
}


// =============================================
// TYPING INDICATOR
// =============================================

function showTyping() {

    removeTyping();

    const typingDiv = document.createElement("div");

    typingDiv.className = "typing-message";
    typingDiv.id = "typing-indicator";

    const avatar = document.createElement("div");

    avatar.className = "avatar";
    avatar.textContent = "AI";

    const content = document.createElement("div");
    content.className = "typing-content";

    const label = document.createElement("div");

    label.className = "typing-label";
    label.textContent = "Smart Support is thinking...";

    const dots = document.createElement("div");
    dots.className = "typing-dots";

    for (let i = 0; i < 3; i++) {

        const dot = document.createElement("span");
        dots.appendChild(dot);
    }

    content.appendChild(label);
    content.appendChild(dots);

    typingDiv.appendChild(avatar);
    typingDiv.appendChild(content);

    chatBox.appendChild(typingDiv);

    chatBox.scrollTop = chatBox.scrollHeight;
}

function removeTyping() {

    const indicator = document.getElementById("typing-indicator");

    if (indicator) {
        indicator.remove();
    }
}


// =============================================
// CONVERSATION HISTORY
// =============================================

function updateHistory() {

    historyContainer.innerHTML = "";

    const query = searchInput.value.trim().toLowerCase();

    const filteredChats = savedChats.filter(chat =>
        (chat.businessFile || "technova.txt") === selectedBusiness &&
        chat.title.toLowerCase().includes(query)
    );

    if (filteredChats.length === 0) {

        const empty = document.createElement("div");

        empty.className = "history-empty";

        empty.textContent = query
            ? "No matching conversations."
            : "Your conversations will appear here.";

        historyContainer.appendChild(empty);
        return;
    }

    filteredChats.forEach(chat => {

        const item = document.createElement("div");

        item.className = "history-item";

        if (currentChat && currentChat.id === chat.id) {
            item.classList.add("selected");
        }

        const title = document.createElement("span");

        title.className = "history-title";
        title.textContent = chat.title;
        title.title = "Double-click to rename";

        title.addEventListener("click", () => {
            loadChat(chat.id);
        });

        title.addEventListener("dblclick", event => {

            event.stopPropagation();

            const newTitle = prompt("Rename conversation:", chat.title);

            if (newTitle && newTitle.trim()) {

                chat.title = newTitle.trim().slice(0, 70);

                saveChatsToStorage();
                updateHistory();
            }
        });

        const deleteButton = document.createElement("button");

        deleteButton.className = "history-delete";
        deleteButton.textContent = "×";
        deleteButton.title = "Delete conversation";

        deleteButton.addEventListener("click", event => {

            event.stopPropagation();

            deleteChat(chat.id);
        });

        item.appendChild(title);
        item.appendChild(deleteButton);

        historyContainer.appendChild(item);
    });
}

searchInput.addEventListener("input", updateHistory);


// =============================================
// SAVE CURRENT CHAT
// =============================================

function saveCurrentChat() {

    if (!currentChat || currentChat.messages.length === 0) {
        return;
    }

    currentChat.updatedAt = new Date().toISOString();

    const existingIndex = savedChats.findIndex(
        chat => chat.id === currentChat.id
    );

    if (existingIndex >= 0) {

        savedChats[existingIndex] = currentChat;

    } else {

        savedChats.unshift(currentChat);
    }

    saveChatsToStorage();
    updateHistory();
}


// =============================================
// CREATE NEW CHAT
// =============================================

function startNewChat() {

    if (isWaiting) {
        showToast("Please wait for the current response.");
        return;
    }

    saveCurrentChat();

    currentChat = null;

    input.value = "";

    showWelcome();
    updateHistory();
    closeSidebar();

    input.focus();
}

newChatButton.addEventListener("click", startNewChat);


// =============================================
// LOAD CHAT
// =============================================

function loadChat(chatId) {

    if (isWaiting) {
        showToast("Please wait for the current response.");
        return;
    }

    const chat = savedChats.find(item => item.id === chatId);

    if (!chat) {
        return;
    }

    if ((chat.businessFile || "technova.txt") !== selectedBusiness) {
        showToast("This conversation belongs to another business.");
        return;
    }

    currentChat = chat;

    renderConversation();
    updateHistory();
    closeSidebar();

    input.focus();
}


// =============================================
// DELETE CHAT
// =============================================

function deleteChat(chatId) {

    const confirmed = confirm(
        "Delete this conversation? This cannot be undone."
    );

    if (!confirmed) {
        return;
    }

    savedChats = savedChats.filter(chat => chat.id !== chatId);

    if (currentChat && currentChat.id === chatId) {
        currentChat = null;
        showWelcome();
    }

    saveChatsToStorage();
    updateHistory();

    showToast("Conversation deleted.");
}


// =============================================
// EXPORT CHAT
// =============================================

function exportConversation() {

    if (!currentChat || currentChat.messages.length === 0) {
        showToast("There is no conversation to export.");
        return;
    }

    const lines = [
        "Smart Support — Conversation",
        "Business: " + getSelectedBusinessName(),
        "Date: " + new Date().toLocaleString(),
        "----------------------------------------",
        ""
    ];

    currentChat.messages.forEach(message => {

        const speaker = message.role === "user"
            ? "Customer"
            : "Smart Support";

        lines.push(speaker + ":");
        lines.push(message.content);
        lines.push("");
    });

    const blob = new Blob(
        [lines.join("\n")],
        { type: "text/plain;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "smart-support-conversation.txt";

    link.click();

    URL.revokeObjectURL(url);

    showToast("Conversation exported.");
}

exportButton.addEventListener("click", exportConversation);


// =============================================
// SEND TO FLASK / OPENAI
// =============================================

async function requestAI() {

    if (!currentChat || isWaiting) {
        return;
    }

    isWaiting = true;
    sendButton.disabled = true;

    showTyping();

    try {

        const response = await fetch("/chat", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                business_file: selectedBusiness,
                messages: currentChat.messages
                    .slice(-20)
                    .map(message => ({
                        role: message.role,
                        content: message.content
                    }))
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.reply || "The AI service returned an error."
            );
        }

        if (!data.reply || typeof data.reply !== "string") {
            throw new Error("The AI returned an empty response.");
        }

        currentChat.messages.push({
            id: createId(),
            role: "assistant",
            content: data.reply
        });

        removeTyping();

        addMessage(data.reply, "ai", {
            id: currentChat.messages[currentChat.messages.length - 1].id
        });

        saveCurrentChat();

    } catch (error) {

        removeTyping();

        console.error("Chat error:", error);

        showToast(error.message || "Something went wrong.");

    } finally {

        removeTyping();

        isWaiting = false;
        sendButton.disabled = false;

        input.focus();
    }
}


// =============================================
// SEND CUSTOMER MESSAGE
// =============================================

async function sendMessage(messageOverride = null) {

    if (isWaiting) {
        return;
    }

    const message = (
        messageOverride !== null
            ? messageOverride
            : input.value
    ).trim();

    if (!message) {
        return;
    }

    if (!currentChat) {

        currentChat = {
            id: createId(),
            title: message.slice(0, 45),
            businessFile: selectedBusiness,
            messages: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
    }

    hideWelcome();

    currentChat.messages.push({
        id: createId(),
        role: "user",
        content: message
    });

    addMessage(message, "user");

    input.value = "";
    input.style.height = "auto";

    saveCurrentChat();

    await requestAI();
}


// =============================================
// REGENERATE LAST AI RESPONSE
// =============================================

async function regenerateResponse() {

    if (isWaiting || !currentChat) {
        return;
    }

    const messages = currentChat.messages;

    if (
        messages.length < 2 ||
        messages[messages.length - 1].role !== "assistant"
    ) {
        showToast("There is no response to regenerate.");
        return;
    }

    messages.pop();

    renderConversation();

    await requestAI();
}


// =============================================
// MESSAGE ACTIONS
// =============================================

chatBox.addEventListener("click", async event => {

    const button = event.target.closest("[data-action]");

    if (!button) {
        return;
    }

    const messageDiv = button.closest(".message");

    if (!messageDiv) {
        return;
    }

    const messageId = messageDiv.dataset.messageId;

    if (!currentChat) {
        return;
    }

    const message = currentChat.messages.find(
        item => item.id === messageId
    );

    if (!message) {
        return;
    }

    const action = button.dataset.action;

    if (action === "copy") {

        try {
            await navigator.clipboard.writeText(message.content);
            showToast("Response copied.");
        } catch {
            showToast("Could not copy response.");
        }
    }

    if (action === "regenerate") {

        if (
            currentChat.messages[
                currentChat.messages.length - 1
            ].id === messageId
        ) {
            await regenerateResponse();
        } else {
            showToast("Only the latest response can be regenerated.");
        }
    }

    if (action === "like") {
        button.textContent = "♥ Helpful";
        button.disabled = true;
        showToast("Thanks for your feedback.");
    }

    if (action === "dislike") {
        button.textContent = "Feedback received";
        button.disabled = true;
        showToast("Thanks for helping us improve.");
    }
});


// =============================================
// COMPOSER EVENTS
// =============================================

sendButton.addEventListener("click", () => sendMessage());

input.addEventListener("input", () => {

    input.style.height = "auto";

    input.style.height =
        Math.min(input.scrollHeight, 130) + "px";
});

input.addEventListener("keydown", event => {

    if (event.key === "Enter" && !event.shiftKey) {

        event.preventDefault();

        sendMessage();
    }
});


// =============================================
// WELCOME PROMPT BUTTONS
// =============================================

document.querySelectorAll(".prompt-card").forEach(button => {

    button.addEventListener("click", () => {

        sendMessage(button.dataset.message);
    });
});


// =============================================
// SETTINGS
// =============================================

settingsButton.addEventListener("click", () => {
    settingsModal.hidden = false;
});

closeSettings.addEventListener("click", () => {
    settingsModal.hidden = true;
});

settingsModal.addEventListener("click", event => {

    if (event.target === settingsModal) {
        settingsModal.hidden = true;
    }
});

clearHistoryButton.addEventListener("click", () => {

    const confirmed = confirm(
        "Delete all saved conversations from this browser?"
    );

    if (!confirmed) {
        return;
    }

    savedChats = [];
    currentChat = null;

    saveChatsToStorage();
    updateHistory();
    showWelcome();

    settingsModal.hidden = true;

    showToast("All conversations cleared.");
});


// =============================================
// BUSINESS SELECTION
// =============================================

function getSelectedBusinessName() {
    const selected = availableBusinesses.find(item => item.id === selectedBusiness);
    return selected ? selected.name : selectedBusiness;
}

async function loadBusinesses() {
    try {
        const response = await fetch("/businesses");
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.businesses) || !data.businesses.length) {
            throw new Error(data.error || "Could not load businesses.");
        }

        availableBusinesses = data.businesses;
        if (!availableBusinesses.some(item => item.id === selectedBusiness)) {
            selectedBusiness = data.default_business || availableBusinesses[0].id;
        }

        businessSelect.innerHTML = "";
        availableBusinesses.forEach(item => {
            const option = document.createElement("option");
            option.value = item.id;
            option.textContent = item.name;
            businessSelect.appendChild(option);
        });

        businessSelect.value = selectedBusiness;
        businessSelect.disabled = false;
        localStorage.setItem(BUSINESS_KEY, selectedBusiness);
        sidebarBusinessName.textContent = getSelectedBusinessName();
        updateHistory();
    } catch (error) {
        console.error("Business loading error:", error);
        businessSelect.innerHTML = '<option value="">Businesses unavailable</option>';
        businessSelect.disabled = true;
        showToast("Could not load business options.");
    }
}

businessSelect.addEventListener("change", () => {
    if (isWaiting) {
        businessSelect.value = selectedBusiness;
        showToast("Please wait for the current response.");
        return;
    }

    const nextBusiness = businessSelect.value;
    if (!availableBusinesses.some(item => item.id === nextBusiness)) return;

    saveCurrentChat();
    selectedBusiness = nextBusiness;
    localStorage.setItem(BUSINESS_KEY, selectedBusiness);
    sidebarBusinessName.textContent = getSelectedBusinessName();
    currentChat = null;
    input.value = "";
    showWelcome();
    updateHistory();
    showToast("Switched to " + getSelectedBusinessName() + ". New conversation started.");
});


// =============================================
// INITIALIZE APPLICATION
// =============================================

loadChatsFromStorage();

loadBusinesses();

updateHistory();

showWelcome();

