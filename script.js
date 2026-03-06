/**
 * Multi-Model AI Chatbot
 * Handles API key storage, chat UI interaction, and API communication (Groq + NVIDIA).
 */

document.addEventListener('DOMContentLoaded', () => {

    // --- DOM Elements ---
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsModal = document.getElementById('settingsModal');
    const closeSettingsBtn = document.getElementById('closeSettingsBtn');
    const saveSettingsBtn = document.getElementById('saveSettingsBtn');
    const apiKeyInput = document.getElementById('apiKeyInput');
    const toggleApiKeyVis = document.getElementById('toggleApiKeyVis');

    // NVIDIA specific elements
    const nvidiaApiKeyInput = document.getElementById('nvidiaApiKeyInput');
    const toggleNvidiaKeyVis = document.getElementById('toggleNvidiaKeyVis');
    const modelSelector = document.getElementById('modelSelector');

    // Chat interface elements
    const chatContainer = document.getElementById('chatContainer');
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    const scrollToBottomBtn = document.getElementById('scrollToBottomBtn');
    const modelFooterText = document.getElementById('modelFooterText');

    // Image upload elements
    const attachImageBtn = document.getElementById('attachImageBtn');
    const imageInput = document.getElementById('imageInput');
    const imagePreviewContainer = document.getElementById('imagePreviewContainer');
    const imagePreview = document.getElementById('imagePreview');
    const removeImageBtn = document.getElementById('removeImageBtn');

    // --- Constants & Config ---
    const GROQ_API_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
    const GROQ_MODEL = 'llama-3.3-70b-versatile';

    // Pointing to your local Node.js proxy to bypass CORS
    const NVIDIA_API_ENDPOINT = 'http://localhost:3000/api/nvidia';
    const NVIDIA_MODEL = 'moonshotai/kimi-k2.5';

    // State
    let conversationHistory = [
        { role: 'system', content: 'You are a helpful, intelligent assistant. Use markdown formatting for lists, code blocks, bold, etc.' }
    ];
    let currentImageBase64 = null;

    // --- Marked.js Configuration ---
    marked.setOptions({
        highlight: function (code, lang) {
            const language = hljs.getLanguage(lang) ? lang : 'plaintext';
            return hljs.highlight(code, { language }).value;
        },
        langPrefix: 'hljs language-',
        breaks: true,
    });

    // --- Initialization ---
    init();

    function init() {
        // Load API Keys from LocalStorage
        const savedGroqKey = localStorage.getItem('groq_api_key');
        const savedNvidiaKey = localStorage.getItem('nvidia_api_key');

        if (savedGroqKey) apiKeyInput.value = savedGroqKey;
        if (savedNvidiaKey) nvidiaApiKeyInput.value = savedNvidiaKey;

        if (!savedGroqKey && !savedNvidiaKey) {
            // Auto open settings if no keys are found
            setTimeout(() => openSettings(), 500);
        }

        updateUIPerModel();

        // Setup Event Listeners
        messageInput.addEventListener('input', autoResizeTextarea);
        settingsBtn.addEventListener('click', openSettings);
        closeSettingsBtn.addEventListener('click', closeSettings);
        saveSettingsBtn.addEventListener('click', saveApiKeys);
        modelSelector.addEventListener('change', updateUIPerModel);

        toggleApiKeyVis.addEventListener('click', () => toggleVisibility(apiKeyInput, toggleApiKeyVis));
        toggleNvidiaKeyVis.addEventListener('click', () => toggleVisibility(nvidiaApiKeyInput, toggleNvidiaKeyVis));

        // Image Event Listeners
        attachImageBtn.addEventListener('click', () => {
            if (modelSelector.value === 'groq') {
                alert("Llama 3.3 doesn't support images. Please switch to NVIDIA (Kimi k2.5 Vision) to upload images.");
                return;
            }
            imageInput.click();
        });

        imageInput.addEventListener('change', handleImageUpload);
        removeImageBtn.addEventListener('click', removeImage);

        sendBtn.addEventListener('click', handleSend);
        messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
            }
        });

        chatContainer.addEventListener('scroll', handleScroll);
        scrollToBottomBtn.addEventListener('click', () => {
            chatContainer.scrollTo({ top: chatContainer.scrollHeight, behavior: 'smooth' });
        });
    }

    // --- UI Helpers ---

    function toggleVisibility(inputEl, btnEl) {
        const type = inputEl.getAttribute('type') === 'password' ? 'text' : 'password';
        inputEl.setAttribute('type', type);
        const icon = btnEl.querySelector('i');
        icon.className = type === 'password' ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
    }

    function updateUIPerModel() {
        const isGroq = modelSelector.value === 'groq';
        if (isGroq) {
            modelFooterText.textContent = 'Powered by Groq • Llama 3.3 70B';
            // If image is attached, remove it and warn
            if (currentImageBase64) {
                removeImage();
                alert("Llama 3.3 doesn't support images. Your attached image has been removed.");
            }
            attachImageBtn.style.opacity = '0.5';
            attachImageBtn.style.cursor = 'not-allowed';
        } else {
            modelFooterText.textContent = 'Powered by NVIDIA • Kimi k2.5 Vision';
            attachImageBtn.style.opacity = '1';
            attachImageBtn.style.cursor = 'pointer';
        }
    }

    function openSettings() {
        settingsModal.classList.remove('hidden');
    }

    function closeSettings() {
        settingsModal.classList.add('hidden');
    }

    function saveApiKeys() {
        const groqKey = apiKeyInput.value.trim();
        const nvidiaKey = nvidiaApiKeyInput.value.trim();

        let hasOneKey = false;
        if (groqKey) {
            localStorage.setItem('groq_api_key', groqKey);
            hasOneKey = true;
        } else {
            localStorage.removeItem('groq_api_key');
        }

        if (nvidiaKey) {
            localStorage.setItem('nvidia_api_key', nvidiaKey);
            hasOneKey = true;
        } else {
            localStorage.removeItem('nvidia_api_key');
        }

        if (hasOneKey) {
            closeSettings();
        } else {
            alert('Please enter at least one API Key (Groq or NVIDIA).');
        }
    }

    function autoResizeTextarea() {
        messageInput.style.height = 'auto';
        messageInput.style.height = (messageInput.scrollHeight) + 'px';
        if (messageInput.value === '') {
            messageInput.style.height = 'auto';
        }
    }

    function handleScroll() {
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

    // --- Image Handling ---

    function handleImageUpload(e) {
        const file = e.target.files[0];
        if (!file) return;

        if (modelSelector.value === 'groq') {
            alert("Llama 3.3 doesn't support images.");
            e.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            currentImageBase64 = event.target.result;
            imagePreview.src = currentImageBase64;
            imagePreviewContainer.classList.remove('hidden');
        };
        reader.readAsDataURL(file);
    }

    function removeImage() {
        currentImageBase64 = null;
        imagePreview.src = '';
        imageInput.value = ''; // clear input
        imagePreviewContainer.classList.add('hidden');
    }


    // --- Chat Logic ---

    async function handleSend() {
        const text = messageInput.value.trim();
        if (!text && !currentImageBase64) return;

        const selectedModel = modelSelector.value;
        const isNvidia = selectedModel === 'nvidia';

        // Validation
        const apiKey = localStorage.getItem(isNvidia ? 'nvidia_api_key' : 'groq_api_key');
        if (!apiKey) {
            openSettings();
            alert(`Please configure your ${isNvidia ? 'NVIDIA' : 'Groq'} API Key first.`);
            return;
        }

        if (!isNvidia && currentImageBase64) {
            alert("Llama 3.3 doesn't support images.");
            removeImage();
            return;
        }

        // Add User Message to UI
        let userDisplayHtml = escapeHTML(text).replace(/\n/g, '<br>');
        if (currentImageBase64) {
            userDisplayHtml += `<br><img src="${currentImageBase64}" style="max-height: 200px; border-radius: 8px; margin-top: 10px; display: block;">`;
        }
        addMessageToUI('user', userDisplayHtml, true); // true = bypass escape for the image HTML

        // Build Payload Content
        let payloadContent = text || "Please explain this image.";
        // Format exactly as requested for NVIDIA Kimi k2.5 Vision:
        if (isNvidia && currentImageBase64) {
            payloadContent = `${text} <img src="${currentImageBase64}" />`;
        }

        // Update History
        conversationHistory.push({ role: 'user', content: payloadContent });

        // Clear input
        messageInput.value = '';
        autoResizeTextarea();
        if (currentImageBase64) removeImage();

        const typingId = showTypingIndicator();
        scrollToBottom();
        setLoadingState(true);

        try {
            if (isNvidia) {
                await fetchNvidiaStream(apiKey, typingId);
            } else {
                await fetchGroq(apiKey, typingId);
            }
        } catch (error) {
            console.error('API Error:', error);
            removeMessage(typingId);
            addMessageToUI('error', `**Network Error**: Failed to connect to the ${isNvidia ? 'NVIDIA' : 'Groq'} API. Please check your internet connection or API key.`);
        } finally {
            setLoadingState(false);
            scrollToBottom();
        }
    }

    // --- Groq Fetch ---
    async function fetchGroq(apiKey, typingId) {
        const response = await fetch(GROQ_API_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: GROQ_MODEL,
                messages: conversationHistory,
                temperature: 0.7,
                max_tokens: 2048
            })
        });

        const data = await response.json();

        if (!response.ok) {
            removeMessage(typingId);
            const errorMsg = data.error?.message || `HTTP Error ${response.status}`;
            addMessageToUI('error', `**Error**: ${errorMsg}`);
            return;
        }

        const aiText = data.choices[0].message.content;
        removeMessage(typingId);
        addMessageToUI('ai', aiText);
        conversationHistory.push({ role: 'assistant', content: aiText });
        applyHighlighting();
    }

    // --- NVIDIA SSE Stream ---
    async function fetchNvidiaStream(apiKey, typingId) {
        const response = await fetch(NVIDIA_API_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
                'Accept': 'text/event-stream'
            },
            body: JSON.stringify({
                model: NVIDIA_MODEL,
                messages: conversationHistory,
                temperature: 0.7,
                max_tokens: 2048,
                stream: true // request SSE
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            removeMessage(typingId);
            let errorMsg = `HTTP Error ${response.status}`;
            try {
                const errObj = JSON.parse(errorText);
                errorMsg = errObj.error?.message || errorMsg;
            } catch (e) {
                errorMsg = errorText || errorMsg;
            }
            addMessageToUI('error', `**Error**: ${errorMsg}`);
            return;
        }

        // Prepare DOM for streaming response
        removeMessage(typingId);
        const { messageDiv, contentDiv } = createEmptyAIMessage();
        let fullAiText = "";

        // Read stream
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let done = false;
        let buffer = '';

        while (!done) {
            const { value, done: readerDone } = await reader.read();
            done = readerDone;
            if (value) {
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');

                // Keep the last partial line in the buffer
                buffer = lines.pop() || '';

                for (const line of lines) {
                    const trimmed = line.trim();
                    if (trimmed.startsWith('data: ')) {
                        const dataStr = trimmed.substring(6);

                        if (dataStr === '[DONE]') {
                            break;
                        }

                        try {
                            const dataObj = JSON.parse(dataStr);
                            if (dataObj.choices && dataObj.choices[0].delta && dataObj.choices[0].delta.content) {
                                fullAiText += dataObj.choices[0].delta.content;
                                // Update UI iteratively
                                contentDiv.innerHTML = DOMPurify.sanitize(marked.parse(fullAiText));
                                scrollToBottom();
                            }
                        } catch (e) {
                            // Non-fatal parse error on partial chunks
                        }
                    }
                }
            }
        }

        // Stream complete
        conversationHistory.push({ role: 'assistant', content: fullAiText });
        applyHighlighting();
    }


    // --- Message HTML Generators ---

    function createEmptyAIMessage() {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ai-message';

        messageDiv.innerHTML = `
            <div class="avatar ai-avatar"><i class="fa-solid fa-robot"></i></div>
            <div class="message-content"></div>
        `;

        const contentDiv = messageDiv.querySelector('.message-content');
        chatContainer.appendChild(messageDiv);
        scrollToBottom();

        return { messageDiv, contentDiv };
    }

    function addMessageToUI(role, content, bypassEscape = false) {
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

        let parsedContent = content;
        if (role === 'ai' || role === 'error') {
            const rawMarkup = marked.parse(content);
            parsedContent = DOMPurify.sanitize(rawMarkup);
        } else {
            if (bypassEscape) {
                // Image tag already added safely in code
                parsedContent = `<p>${content}</p>`;
            } else {
                parsedContent = `<p>${escapeHTML(content).replace(/\n/g, '<br>')}</p>`;
            }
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

    function applyHighlighting() {
        document.querySelectorAll('pre code').forEach((block) => {
            hljs.highlightElement(block);
        });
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