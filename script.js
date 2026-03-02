/**
 * Groq AI Chatbot
 * Handles API key storage, chat UI interaction, and API communication.
 */

document.addEventListener('DOMContentLoaded', () => {

    // --- DOM Elements ---
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsModal = document.getElementById('settingsModal');
    const closeSettingsBtn = document.getElementById('closeSettingsBtn');
    const saveSettingsBtn = document.getElementById('saveSettingsBtn');
    const apiKeyInput = document.getElementById('apiKeyInput');
    const toggleApiKeyVis = document.getElementById('toggleApiKeyVis');

    const chatContainer = document.getElementById('chatContainer');
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    const scrollToBottomBtn = document.getElementById('scrollToBottomBtn');

    // --- Constants & Config ---
    const API_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
    const MODEL = 'llama-3.3-70b-versatile'; // Fast Groq Model

    // Conversation history to maintain context
    let conversationHistory = [
        { role: 'system', content: 'You are a helpful, intelligent assistant. Use markdown formatting for lists, code blocks, bold, etc.' }
    ];

    // --- Marked.js Configuration ---
    // Configure Marked to use highlight.js for code blocks
    marked.setOptions({
        highlight: function (code, lang) {
            const language = hljs.getLanguage(lang) ? lang : 'plaintext';
            return hljs.highlight(code, { language }).value;
        },
        langPrefix: 'hljs language-',
        breaks: true, // Convert \n to <br>
    });

    // --- Initialization ---
    init();

    function init() {
        // Load API Key from LocalStorage
        const savedKey = localStorage.getItem('groq_api_key');
        if (savedKey) {
            apiKeyInput.value = savedKey;
        } else {
            // Auto open settings if no key is found
            setTimeout(() => openSettings(), 500);
        }

        // Auto-resize textarea
        messageInput.addEventListener('input', autoResizeTextarea);

        // Setup Event Listeners
        settingsBtn.addEventListener('click', openSettings);
        closeSettingsBtn.addEventListener('click', closeSettings);
        saveSettingsBtn.addEventListener('click', saveApiKey);

        toggleApiKeyVis.addEventListener('click', () => {
            const type = apiKeyInput.getAttribute('type') === 'password' ? 'text' : 'password';
            apiKeyInput.setAttribute('type', type);
            const icon = toggleApiKeyVis.querySelector('i');
            icon.className = type === 'password' ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
        });

        sendBtn.addEventListener('click', handleSend);

        messageInput.addEventListener('keydown', (e) => {
            // Send on Enter (but allow Shift+Enter for new line)
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
            }
        });

        // Scroll events for "Scroll to Top/Bottom" logic if needed
        chatContainer.addEventListener('scroll', handleScroll);
        scrollToBottomBtn.addEventListener('click', () => {
            chatContainer.scrollTo({ top: chatContainer.scrollHeight, behavior: 'smooth' });
        });
    }

    // --- UI Helpers ---

    function openSettings() {
        settingsModal.classList.remove('hidden');
    }

    function closeSettings() {
        if (!localStorage.getItem('groq_api_key')) {
            alert('Please enter a Groq API Key to use the application.');
        }
        settingsModal.classList.add('hidden');
    }

    function saveApiKey() {
        const key = apiKeyInput.value.trim();
        if (key) {
            localStorage.setItem('groq_api_key', key);
            closeSettings();
        } else {
            alert('API Key cannot be empty.');
        }
    }

    function autoResizeTextarea() {
        messageInput.style.height = 'auto'; // Reset height
        messageInput.style.height = (messageInput.scrollHeight) + 'px'; // Set to scroll height
        if (messageInput.value === '') {
            messageInput.style.height = 'auto'; // Reset fully if empty
        }
    }

    function handleScroll() {
        // Show scroll-to-bottom button if user scrolled up
        const scrollpos = chatContainer.scrollTop + chatContainer.clientHeight;
        const diff = chatContainer.scrollHeight - scrollpos;
        if (diff > 100) {
            scrollToBottomBtn.classList.remove('hidden');
        } else {
            scrollToBottomBtn.classList.add('hidden');
        }
    }

    function scrollToBottom() {
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    // --- Chat Logic ---

    async function handleSend() {
        const text = messageInput.value.trim();
        if (!text) return;

        const apiKey = localStorage.getItem('groq_api_key');
        if (!apiKey) {
            openSettings();
            alert('Please configure your Groq API Key first.');
            return;
        }

        // 1. Add User Message to UI
        addMessageToUI('user', text);

        // 2. Clear input
        messageInput.value = '';
        autoResizeTextarea();

        // 3. Update History
        conversationHistory.push({ role: 'user', content: text });

        // 4. Show Typing Indicator
        const typingId = showTypingIndicator();
        scrollToBottom();

        // 5. Disable input while waiting
        setLoadingState(true);

        try {
            // 6. Fetch from Groq API
            const response = await fetch(API_ENDPOINT, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: MODEL,
                    messages: conversationHistory,
                    temperature: 0.7,
                    max_tokens: 2048
                })
            });

            const data = await response.json();

            // Handle Error Responses from API
            if (!response.ok) {
                removeMessage(typingId);
                const errorMsg = data.error?.message || `HTTP Error ${response.status}`;
                addMessageToUI('error', `**Error**: ${errorMsg}`);
                setLoadingState(false);
                return;
            }

            // 7. Get AI Response
            const aiText = data.choices[0].message.content;

            // 8. Remove typing indicator & Add AI Message to UI
            removeMessage(typingId);
            addMessageToUI('ai', aiText);

            // 9. Update History
            conversationHistory.push({ role: 'assistant', content: aiText });

            // Apply syntax highlighting to new code blocks
            document.querySelectorAll('pre code').forEach((block) => {
                hljs.highlightElement(block);
            });

        } catch (error) {
            console.error('API Error:', error);
            removeMessage(typingId);
            addMessageToUI('error', `**Network Error**: Failed to connect to the Groq API. Please check your internet connection or API key.`);
        } finally {
            setLoadingState(false);
            scrollToBottom();
        }
    }

    // --- Message HTML Generators ---

    function addMessageToUI(role, content) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role === 'user' ? 'user-message' : 'ai-message'}`;

        let avatarHTML = '';
        if (role === 'user') {
            avatarHTML = `<div class="avatar user-avatar"><i class="fa-solid fa-user"></i></div>`;
        } else if (role === 'ai') {
            avatarHTML = `<div class="avatar ai-avatar"><i class="fa-solid fa-robot"></i></div>`;
        } else if (role === 'error') {
            avatarHTML = `<div class="avatar ai-avatar" style="background: var(--accent-secondary);"><i class="fa-solid fa-triangle-exclamation"></i></div>`;
        }

        // Parse markdown and sanitize HTML for AI and Error messages
        let parsedContent = content;
        if (role === 'ai' || role === 'error') {
            const rawMarkup = marked.parse(content);
            parsedContent = DOMPurify.sanitize(rawMarkup);
        } else {
            // For user messages, escape HTML to prevent XSS but keep formatting basic
            parsedContent = `<p>${escapeHTML(content).replace(/\n/g, '<br>')}</p>`;
        }

        const messageContentClass = role === 'error' ? 'message-content error-text' : 'message-content';

        messageDiv.innerHTML = `
            ${avatarHTML}
            <div class="${messageContentClass}">
                ${parsedContent}
            </div>
        `;

        chatContainer.appendChild(messageDiv);
        scrollToBottom();
        return messageDiv;
    }

    function showTypingIndicator() {
        const id = 'typing-' + Date.now();
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ai-message';
        messageDiv.id = id;

        messageDiv.innerHTML = `
            <div class="avatar ai-avatar"><i class="fa-solid fa-robot"></i></div>
            <div class="message-content">
                <div class="typing-indicator">
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                </div>
            </div>
        `;

        chatContainer.appendChild(messageDiv);
        return id;
    }

    function removeMessage(id) {
        const el = document.getElementById(id);
        if (el) {
            el.remove();
        }
    }

    function setLoadingState(isLoading) {
        messageInput.disabled = isLoading;
        sendBtn.disabled = isLoading;
        if (isLoading) {
            sendBtn.innerHTML = '<i class="fa-solid fa-spinner loading-spinner"></i>';
        } else {
            sendBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i>';
            messageInput.focus();
        }
    }

    // Helper to escape user input to prevent XSS in user bubbles
    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g,
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag])
        );
    }

});
