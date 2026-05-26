document.addEventListener('DOMContentLoaded', () => {
    // State management
    let apiKey = localStorage.getItem('gemini_api_key') || '';
    let selectedModel = 'gemini-2.5-flash';
    let selectedFormat = 'text';
    let chatSessions = JSON.parse(localStorage.getItem('gemini_sessions')) || [];
    let activeSessionId = null;
    let currentAbortController = null;
    
    // Multimodal attachments state
    let uploadedImageBase64 = '';
    let uploadedImageMime = '';

    // Cache DOM Elements
    const htmlEl = document.documentElement;
    const sidebar = document.getElementById('sidebar');
    const sidebarCollapse = document.getElementById('sidebarCollapse');
    const menuOpen = document.getElementById('menuOpen');
    const mainArea = document.getElementById('mainArea');
    const overlay = document.getElementById('overlay');
    
    const themeToggle = document.getElementById('themeToggle');
    const themeText = themeToggle.querySelector('.theme-text');
    const moonIcon = themeToggle.querySelector('.moon-ico');
    const sunIcon = themeToggle.querySelector('.sun-ico');
    
    const modelSelectorBtn = document.getElementById('modelSelectorBtn');
    const currentModelName = document.getElementById('currentModelName');
    const modelDropdown = document.getElementById('modelDropdown');
    const modelOptions = document.querySelectorAll('.model-option');
    
    const newChatBtn = document.getElementById('newChatBtn');
    const settingsBtn = document.getElementById('settingsBtn');
    const configPanel = document.getElementById('configPanel');
    const configClose = document.getElementById('configClose');
    
    const welcomeScreen = document.getElementById('welcomeScreen');
    const messagesArea = document.getElementById('messagesArea');
    const chatContainer = document.getElementById('chatContainer');
    const historyList = document.getElementById('historyList');
    
    const systemInstructionBar = document.getElementById('systemInstructionBar');
    const systemToggle = document.getElementById('systemToggle');
    const systemPrompt = document.getElementById('systemPrompt');
    
    const userInput = document.getElementById('userInput');
    const sendBtn = document.getElementById('sendBtn');
    const tokenCount = document.getElementById('tokenCount');
    
    const apiKeyInput = document.getElementById('apiKeyInput');
    const showKeyBtn = document.getElementById('showKeyBtn');
    const saveKeyBtn = document.getElementById('saveKeyBtn');
    const apiStatus = document.getElementById('apiStatus');
    
    const tempSlider = document.getElementById('tempSlider');
    const tempVal = document.getElementById('tempVal');
    const topPSlider = document.getElementById('topPSlider');
    const topPVal = document.getElementById('topPVal');
    const maxTokensSlider = document.getElementById('maxTokensSlider');
    const maxTokensVal = document.getElementById('maxTokensVal');
    
    const safetyHate = document.getElementById('safetyHate');
    const safetyHarassment = document.getElementById('safetyHarassment');
    const streamToggle = document.getElementById('streamToggle');
    const formatBtns = document.querySelectorAll('.format-btn');
    const resetConfig = document.getElementById('resetConfig');
    
    const stopContainer = document.getElementById('stopContainer');
    const stopBtn = document.getElementById('stopBtn');

    // ==========================================
    // 1. Initial Setup & Event Listeners
    // ==========================================
    
    // Load Saved Theme
    const savedTheme = localStorage.getItem('gemini_theme') || 'dark';
    htmlEl.setAttribute('data-theme', savedTheme);
    updateThemeUI(savedTheme);

    // Load API Key
    if (apiKey) {
        apiKeyInput.value = apiKey;
        setApiStatus(true, 'API key loaded');
    } else {
        setApiStatus(false, 'No key saved');
    }

    // Refresh Sidebar History List
    renderHistory();

    // Toggle Theme
    themeToggle.addEventListener('click', () => {
        const currentTheme = htmlEl.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        htmlEl.setAttribute('data-theme', newTheme);
        localStorage.setItem('gemini_theme', newTheme);
        updateThemeUI(newTheme);
    });

    // Sidebar Toggling (Mobile & Desktop)
    sidebarCollapse.addEventListener('click', () => {
        sidebar.classList.add('collapsed');
        if (window.innerWidth <= 1024) {
            overlay.classList.remove('active');
        }
    });

    menuOpen.addEventListener('click', () => {
        sidebar.classList.remove('collapsed');
        if (window.innerWidth <= 1024) {
            overlay.classList.add('active');
            configPanel.classList.add('collapsed');
        }
    });

    // Config Panel Toggling
    settingsBtn.addEventListener('click', () => {
        configPanel.classList.toggle('collapsed');
        if (window.innerWidth <= 1024 && !configPanel.classList.contains('collapsed')) {
            overlay.classList.add('active');
            sidebar.classList.add('collapsed');
        }
    });

    configClose.addEventListener('click', () => {
        configPanel.classList.add('collapsed');
        if (window.innerWidth <= 1024) {
            overlay.classList.remove('active');
        }
    });

    // Clicking overlay closes sidebars
    overlay.addEventListener('click', () => {
        sidebar.classList.add('collapsed');
        configPanel.classList.add('collapsed');
        overlay.classList.remove('active');
    });

    // Model Selector Dropdown
    modelSelectorBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        modelSelectorBtn.classList.toggle('active');
        modelDropdown.classList.toggle('active');
    });

    // Model selection
    modelOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            selectedModel = opt.getAttribute('data-model');
            currentModelName.textContent = opt.getAttribute('data-name');
            
            modelOptions.forEach(o => o.classList.remove('active'));
            opt.classList.add('active');
            
            modelDropdown.classList.remove('active');
            modelSelectorBtn.classList.remove('active');
            
            // Save model choice in current session
            if (activeSessionId) {
                const session = chatSessions.find(s => s.id === activeSessionId);
                if (session) {
                    session.model = selectedModel;
                    saveSessions();
                }
            }
        });
    });

    // Close model dropdown when clicking outside
    document.addEventListener('click', () => {
        modelDropdown.classList.remove('active');
        modelSelectorBtn.classList.remove('active');
    });

    // Dynamic Slider Values
    tempSlider.addEventListener('input', () => tempVal.textContent = parseFloat(tempSlider.value).toFixed(2));
    topPSlider.addEventListener('input', () => topPVal.textContent = parseFloat(topPSlider.value).toFixed(2));
    maxTokensSlider.addEventListener('input', () => maxTokensVal.textContent = maxTokensSlider.value);

    // Format Options
    formatBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            formatBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedFormat = btn.getAttribute('data-format');
        });
    });

    // System Instructions Accordion
    systemToggle.addEventListener('click', () => {
        systemInstructionBar.classList.toggle('active');
    });

    // Reset settings
    resetConfig.addEventListener('click', () => {
        tempSlider.value = 1.0;
        tempVal.textContent = '1.00';
        topPSlider.value = 0.95;
        topPVal.textContent = '0.95';
        maxTokensSlider.value = 2048;
        maxTokensVal.textContent = '2048';
        
        safetyHate.value = 'BLOCK_LOW_AND_ABOVE';
        safetyHarassment.value = 'BLOCK_LOW_AND_ABOVE';
        streamToggle.checked = true;
        
        formatBtns.forEach(b => b.classList.remove('active'));
        document.querySelector('.format-btn[data-format="text"]').classList.add('active');
        selectedFormat = 'text';
    });

    // API Key eye toggle
    showKeyBtn.addEventListener('click', () => {
        const type = apiKeyInput.type === 'password' ? 'text' : 'password';
        apiKeyInput.type = type;
        
        const openEye = showKeyBtn.querySelector('.eye-open');
        const closedEye = showKeyBtn.querySelector('.eye-closed');
        if (type === 'text') {
            openEye.style.display = 'none';
            closedEye.style.display = 'block';
        } else {
            openEye.style.display = 'block';
            closedEye.style.display = 'none';
        }
    });

    // Save API key
    saveKeyBtn.addEventListener('click', () => {
        const val = apiKeyInput.value.trim();
        if (val) {
            localStorage.setItem('gemini_api_key', val);
            apiKey = val;
            setApiStatus(true, 'API key saved!');
        } else {
            localStorage.removeItem('gemini_api_key');
            apiKey = '';
            setApiStatus(false, 'No key saved');
        }
    });

    // Chat sessions: New chat click
    newChatBtn.addEventListener('click', () => {
        startNewChat();
    });

    // Send button click
    sendBtn.addEventListener('click', () => {
        if (userInput.value.trim() || uploadedImageBase64) {
            sendMessage();
        }
    });

    // ==========================================
    // 2. Textarea Auto-grow & Send States
    // ==========================================
    
    // Auto-grow input text area and check send button state
    userInput.addEventListener('input', () => {
        userInput.style.height = 'auto';
        userInput.style.height = userInput.scrollHeight + 'px';
        
        const text = userInput.value.trim();
        sendBtn.disabled = !text;
        
        // Token count estimate (approx 4 chars per token)
        const estTokens = Math.ceil(text.length / 4);
        tokenCount.textContent = `${estTokens.toLocaleString()} / 1,048,576 tokens`;
    });

    // Handle keypress inside textarea (Enter to send, Shift+Enter to newline)
    userInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (userInput.value.trim() && !sendBtn.disabled) {
                sendMessage();
            }
        }
    });

    // Handle suggestion chips
    document.querySelectorAll('.chip').forEach(chip => {
        chip.addEventListener('click', () => {
            userInput.value = chip.getAttribute('data-text');
            userInput.style.height = 'auto';
            userInput.style.height = userInput.scrollHeight + 'px';
            sendBtn.disabled = false;
            userInput.focus();
        });
    });

    // Stop generation
    stopBtn.addEventListener('click', () => {
        if (currentAbortController) {
            currentAbortController.abort();
            currentAbortController = null;
            toggleStopBtn(false);
            
            // Add a cancellation note
            const activeSession = chatSessions.find(s => s.id === activeSessionId);
            if (activeSession && activeSession.messages.length > 0) {
                const lastMsg = activeSession.messages[activeSession.messages.length - 1];
                if (lastMsg.role === 'assistant' && lastMsg.text.endsWith('<span class="streaming-cursor"></span>')) {
                    lastMsg.text = lastMsg.text.replace('<span class="streaming-cursor"></span>', ' *[Generation stopped by user]*');
                    renderMessages(activeSession);
                    saveSessions();
                }
            }
        }
    });

    // ==========================================
    // 3. Dynamic Tool Additions (Multimodal & Speech)
    // ==========================================
    
    // 3a. Multimodal Image Attachment
    const uploadBtn = document.querySelector('button[title="Upload image"]');
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.className = 'hidden-file-input';
    document.body.appendChild(fileInput);

    const previewContainer = document.createElement('div');
    previewContainer.className = 'preview-container';
    const inputBox = document.getElementById('inputBox');
    inputBox.insertBefore(previewContainer, userInput);

    uploadBtn.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                uploadedImageBase64 = event.target.result.split(',')[1];
                uploadedImageMime = file.type;
                
                previewContainer.innerHTML = `
                    <div class="preview-item">
                        <img src="${event.target.result}">
                        <button class="remove-preview-btn">&times;</button>
                    </div>
                `;
                previewContainer.style.display = 'flex';
                sendBtn.disabled = false;
                
                // Bind close preview
                previewContainer.querySelector('.remove-preview-btn').addEventListener('click', () => {
                    clearImageAttachment();
                    if (!userInput.value.trim()) {
                        sendBtn.disabled = true;
                    }
                });
            };
            reader.readAsDataURL(file);
        }
    });

    function clearImageAttachment() {
        uploadedImageBase64 = '';
        uploadedImageMime = '';
        previewContainer.innerHTML = '';
        previewContainer.style.display = 'none';
        fileInput.value = '';
    }

    // 3b. Speech Recognition (Microphone)
    const micBtn = document.querySelector('button[title="Microphone"]');
    let recognition = null;
    let isRecording = false;

    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        
        recognition.onstart = () => {
            isRecording = true;
            micBtn.style.color = '#ea4335';
            userInput.placeholder = 'Listening... Speak now.';
        };
        
        recognition.onend = () => {
            isRecording = false;
            micBtn.style.color = '';
            userInput.placeholder = 'Type a message...';
        };
        
        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            userInput.value += (userInput.value ? ' ' : '') + transcript;
            userInput.style.height = 'auto';
            userInput.style.height = userInput.scrollHeight + 'px';
            sendBtn.disabled = false;
            
            // Auto update token count estimate
            const estTokens = Math.ceil(userInput.value.length / 4);
            tokenCount.textContent = `${estTokens.toLocaleString()} / 1,048,576 tokens`;
        };
        
        micBtn.addEventListener('click', () => {
            if (isRecording) {
                recognition.stop();
            } else {
                recognition.start();
            }
        });
    } else {
        micBtn.title = 'Speech recognition not supported in this browser';
        micBtn.style.opacity = '0.4';
        micBtn.style.cursor = 'not-allowed';
    }

    // ==========================================
    // 4. Core Logic Functions
    // ==========================================

    function updateThemeUI(theme) {
        if (theme === 'light') {
            themeText.textContent = 'Dark mode';
            moonIcon.style.display = 'block';
            sunIcon.style.display = 'none';
        } else {
            themeText.textContent = 'Light mode';
            moonIcon.style.display = 'none';
            sunIcon.style.display = 'block';
        }
    }

    function setApiStatus(success, message) {
        apiStatus.textContent = message;
        apiStatus.className = 'api-status ' + (success ? 'connected' : 'disconnected');
    }

    function startNewChat() {
        activeSessionId = null;
        welcomeScreen.style.display = 'flex';
        messagesArea.style.display = 'none';
        messagesArea.innerHTML = '';
        userInput.value = '';
        userInput.style.height = 'auto';
        sendBtn.disabled = true;
        tokenCount.textContent = '0 / 1,048,576 tokens';
        clearImageAttachment();
        
        // Remove active state from sidebar items
        document.querySelectorAll('.history-item').forEach(item => {
            item.classList.remove('active');
        });
        
        if (window.innerWidth <= 1024) {
            sidebar.classList.add('collapsed');
            overlay.classList.remove('active');
        }
    }

    function renderHistory() {
        historyList.innerHTML = '';
        if (chatSessions.length === 0) {
            historyList.innerHTML = '<div class="history-empty">No conversations yet</div>';
            return;
        }

        chatSessions.forEach(session => {
            const item = document.createElement('div');
            item.className = `history-item ${session.id === activeSessionId ? 'active' : ''}`;
            item.setAttribute('data-id', session.id);
            
            item.innerHTML = `
                <span class="history-title-text">${session.title}</span>
                <button class="history-delete-btn" title="Delete conversation">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                </button>
            `;
            
            // Switch session on click
            item.addEventListener('click', (e) => {
                if (e.target.closest('.history-delete-btn')) {
                    e.stopPropagation();
                    deleteSession(session.id);
                    return;
                }
                loadSession(session.id);
            });
            
            historyList.appendChild(item);
        });
    }

    function saveSessions() {
        localStorage.setItem('gemini_sessions', JSON.stringify(chatSessions));
    }

    function loadSession(id) {
        activeSessionId = id;
        const session = chatSessions.find(s => s.id === id);
        if (!session) return;
        
        // Update Model Selector state to match session
        selectedModel = session.model || 'gemini-2.5-flash';
        const opt = document.querySelector(`.model-option[data-model="${selectedModel}"]`);
        if (opt) {
            currentModelName.textContent = opt.getAttribute('data-name');
            modelOptions.forEach(o => o.classList.remove('active'));
            opt.classList.add('active');
        }
        
        // Update System Instruction state
        systemPrompt.value = session.systemInstruction || '';
        if (session.systemInstruction) {
            systemInstructionBar.classList.add('active');
        } else {
            systemInstructionBar.classList.remove('active');
        }

        welcomeScreen.style.display = 'none';
        messagesArea.style.display = 'flex';
        renderMessages(session);
        renderHistory();
        clearImageAttachment();
        
        // Scroll to bottom
        chatContainer.scrollTop = chatContainer.scrollHeight;
        
        if (window.innerWidth <= 1024) {
            sidebar.classList.add('collapsed');
            overlay.classList.remove('active');
        }
    }

    function deleteSession(id) {
        chatSessions = chatSessions.filter(s => s.id !== id);
        saveSessions();
        if (activeSessionId === id) {
            startNewChat();
        }
        renderHistory();
    }

    function renderMessages(session) {
        messagesArea.innerHTML = '';
        session.messages.forEach(msg => {
            const messageEl = document.createElement('div');
            messageEl.className = `message ${msg.role === 'user' ? 'message-user' : 'message-bot'}`;
            
            let imageMarkup = '';
            if (msg.imageSrc) {
                imageMarkup = `<div class="image-attachment"><img src="${msg.imageSrc}"></div>`;
            }
            
            const avatarSvg = msg.role === 'user' 
                ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`
                : `<svg viewBox="0 0 28 28" fill="none"><path d="M14 28C14 26.0633 13.6267 24.2433 12.88 22.54C12.1567 20.8367 11.165 19.355 9.905 18.095C8.645 16.835 7.16333 15.8433 5.46 15.12C3.75667 14.3733 1.93667 14 0 14C1.93667 14 3.75667 13.6383 5.46 12.915C7.16333 12.1683 8.645 11.165 9.905 9.905C11.165 8.645 12.1567 7.16333 12.88 5.46C13.6267 3.75667 14 1.93667 14 0C14 1.93667 14.3617 3.75667 15.085 5.46C15.8317 7.16333 16.835 8.645 18.095 9.905C19.355 11.165 20.8367 12.1683 22.54 12.915C24.2433 13.6383 26.0633 14 28 14C26.0633 14 24.2433 14.3733 22.54 15.12C20.8367 15.8433 19.355 16.835 18.095 18.095C16.835 19.355 15.8317 20.8367 15.085 22.54C14.3617 24.2433 14 26.0633 14 28Z" fill="currentColor"/></svg>`;

            messageEl.innerHTML = `
                <div class="avatar">${avatarSvg}</div>
                <div class="message-body">
                    <span class="message-sender">${msg.role === 'user' ? 'You' : 'Gemini'}</span>
                    <div class="message-content">
                        ${msg.isHtml ? msg.text : formatMarkdown(msg.text)}
                        ${imageMarkup}
                    </div>
                </div>
            `;
            
            messagesArea.appendChild(messageEl);
        });
    }

    function toggleStopBtn(show) {
        stopContainer.style.display = show ? 'block' : 'none';
    }

    // ==========================================
    // 5. API Call & Streaming Implementation
    // ==========================================
    
    async function sendMessage() {
        const text = userInput.value.trim();
        
        // Validation: Verify if API key is provided
        if (!apiKey) {
            alert('Please configure your Google Gemini API Key in the settings panel (gear icon) before starting a chat.');
            configPanel.classList.remove('collapsed');
            return;
        }

        if (!text && !uploadedImageBase64) return;

        // Clear user interface input
        userInput.value = '';
        userInput.style.height = 'auto';
        sendBtn.disabled = true;
        tokenCount.textContent = '0 / 1,048,576 tokens';

        let imageSrc = '';
        let attachmentObj = null;
        if (uploadedImageBase64) {
            imageSrc = `data:${uploadedImageMime};base64,${uploadedImageBase64}`;
            attachmentObj = {
                mimeType: uploadedImageMime,
                data: uploadedImageBase64
            };
        }

        // Initialize active session if not already in one
        let session = chatSessions.find(s => s.id === activeSessionId);
        if (!session) {
            const tempTitle = text ? (text.length > 25 ? text.substring(0, 25) + '...' : text) : 'Image upload';
            session = {
                id: 'session-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9),
                title: tempTitle,
                model: selectedModel,
                systemInstruction: systemPrompt.value.trim(),
                messages: []
            };
            chatSessions.unshift(session); // Add to beginning of sessions list
            activeSessionId = session.id;
        }

        // Hide welcome page and reveal chat area
        welcomeScreen.style.display = 'none';
        messagesArea.style.display = 'flex';

        // Add user message
        const userMsg = {
            role: 'user',
            text: text,
            imageSrc: imageSrc,
            image: attachmentObj,
            timestamp: Date.now()
        };
        session.messages.push(userMsg);
        renderMessages(session);
        renderHistory();
        clearImageAttachment();
        
        // Scroll down
        chatContainer.scrollTop = chatContainer.scrollHeight;

        // Initialize bot response container
        const botMsg = {
            role: 'assistant',
            text: '<span class="streaming-cursor"></span>',
            isHtml: true,
            timestamp: Date.now()
        };
        session.messages.push(botMsg);
        renderMessages(session);
        
        const lastMsgEl = messagesArea.lastElementChild;
        const botContentEl = lastMsgEl.querySelector('.message-content');
        
        chatContainer.scrollTop = chatContainer.scrollHeight;

        // Start request
        currentAbortController = new AbortController();
        const streamingEnabled = streamToggle.checked;
        toggleStopBtn(true);

        try {
            // Build the contents payload for Gemini API
            const contents = session.messages.slice(0, -1).map(msg => {
                const parts = [];
                if (msg.text) {
                    parts.push({ text: msg.text });
                }
                if (msg.image) {
                    parts.push({
                        inlineData: {
                            mimeType: msg.image.mimeType,
                            data: msg.image.data
                        }
                    });
                }
                return {
                    role: msg.role === 'assistant' ? 'model' : 'user',
                    parts: parts
                };
            });

            const requestBody = {
                contents: contents,
                generationConfig: {
                    temperature: parseFloat(tempSlider.value),
                    topP: parseFloat(topPSlider.value),
                    maxOutputTokens: parseInt(maxTokensSlider.value),
                    responseMimeType: selectedFormat === 'json' ? 'application/json' : 'text/plain'
                }
            };

            const sysPrompt = systemPrompt.value.trim();
            if (sysPrompt) {
                requestBody.systemInstruction = {
                    parts: [{ text: sysPrompt }]
                };
            }

            const safetySettings = [];
            if (safetyHate.value !== 'BLOCK_NONE') {
                safetySettings.push({
                    category: 'HARM_CATEGORY_HATE_SPEECH',
                    threshold: safetyHate.value
                });
            }
            if (safetyHarassment.value !== 'BLOCK_NONE') {
                safetySettings.push({
                    category: 'HARM_CATEGORY_HARASSMENT',
                    threshold: safetyHarassment.value
                });
            }
            if (safetySettings.length > 0) {
                requestBody.safetySettings = safetySettings;
            }

            const action = streamingEnabled ? 'streamGenerateContent' : 'generateContent';
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:${action}?key=${apiKey}`;

            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody),
                signal: currentAbortController.signal
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData?.error?.message || `HTTP error ${response.status}`);
            }

            let fullBotResponse = '';

            if (streamingEnabled) {
                const reader = response.body.getReader();
                let buffer = '';
                
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    
                    buffer += new TextDecoder().decode(value, { stream: true });
                    
                    // Parse complete JSON blocks from array stream
                    while (true) {
                        buffer = buffer.trim();
                        if (buffer.startsWith('[')) {
                            buffer = buffer.substring(1).trim();
                        }
                        if (buffer.startsWith(',')) {
                            buffer = buffer.substring(1).trim();
                        }
                        if (!buffer.startsWith('{')) {
                            break;
                        }
                        
                        // Parse balanced curly brackets to isolate each JSON chunk
                        let braceCount = 0;
                        let endIdx = -1;
                        let inString = false;
                        let escaped = false;
                        
                        for (let i = 0; i < buffer.length; i++) {
                            const char = buffer[i];
                            if (escaped) {
                                escaped = false;
                                continue;
                            }
                            if (char === '\\') {
                                escaped = true;
                                continue;
                            }
                            if (char === '"') {
                                inString = !inString;
                                continue;
                            }
                            if (!inString) {
                                if (char === '{') braceCount++;
                                else if (char === '}') {
                                    braceCount--;
                                    if (braceCount === 0) {
                                        endIdx = i;
                                        break;
                                    }
                                }
                            }
                        }
                        
                        if (endIdx !== -1) {
                            const jsonStr = buffer.substring(0, endIdx + 1);
                            buffer = buffer.substring(endIdx + 1).trim();
                            
                            try {
                                const jsonObj = JSON.parse(jsonStr);
                                const textChunk = jsonObj?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                                if (textChunk) {
                                    fullBotResponse += textChunk;
                                    botContentEl.innerHTML = formatMarkdown(fullBotResponse) + '<span class="streaming-cursor"></span>';
                                    chatContainer.scrollTop = chatContainer.scrollHeight;
                                }
                            } catch (e) {
                                console.error('Error parsing JSON block:', e);
                            }
                        } else {
                            break; // Wait for more chunks to complete JSON block
                        }
                    }
                }
                
                // Clear cursor and apply final markdown
                botContentEl.innerHTML = formatMarkdown(fullBotResponse);
            } else {
                // Non-streaming response
                const resData = await response.json();
                fullBotResponse = resData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                if (!fullBotResponse) {
                    throw new Error('Received empty response from Gemini API.');
                }
                botContentEl.innerHTML = formatMarkdown(fullBotResponse);
            }

            // Save Response
            botMsg.text = fullBotResponse;
            botMsg.isHtml = false; // Turn back to normal markdown
            saveSessions();
            
        } catch (error) {
            if (error.name === 'AbortError') {
                console.log('Fetch aborted.');
            } else {
                console.error('Gemini API Error:', error);
                botContentEl.innerHTML = `<span style="color:var(--danger)"><strong>Error:</strong> ${error.message || 'Could not connect to Gemini API. Please make sure your API key is correct and valid.'}</span>`;
                botMsg.text = botContentEl.innerHTML;
                botMsg.isHtml = true;
                saveSessions();
            }
        } finally {
            currentAbortController = null;
            toggleStopBtn(false);
            chatContainer.scrollTop = chatContainer.scrollHeight;
        }
    }

    // ==========================================
    // 6. Markdown Renderer Function
    // ==========================================
    
    function formatMarkdown(text) {
        if (!text) return '';
        
        // Escape HTML to prevent injection
        let html = text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
            
        // Pre-formatted code blocks
        const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
        html = html.replace(codeBlockRegex, (match, lang, code) => {
            const language = lang || 'code';
            const uniqueId = 'code-' + Math.random().toString(36).substr(2, 9);
            return `
                <pre><div class="code-header"><span>${language}</span><button class="copy-code-btn" data-target="${uniqueId}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12" style="margin-right:4px;"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>Copy code</button></div><code class="language-${language}" id="${uniqueId}">${code.trim()}</code></pre>
            `;
        });

        // Inline code tags
        html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
        
        // Headers formatting
        html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
        html = html.replace(/^## (.*?)$/gm, '<h2>$1</h2>');
        html = html.replace(/^# (.*?)$/gm, '<h1>$1</h1>');
        
        // Lists formatting (bullets)
        html = html.replace(/^\s*[-*]\s+(.*?)$/gm, '<li>$1</li>');
        html = html.replace(/(<li>.*?<\/li>)/gs, '<ul>$1</ul>');
        html = html.replace(/<\/ul>\s*<ul>/g, ''); // Combine consecutive lists

        // Numbered lists
        html = html.replace(/^\s*(\d+)\.\s+(.*?)$/gm, '<li>$2</li>');
        html = html.replace(/(<li>.*?<\/li>)/gs, '<ol>$1</ol>');
        html = html.replace(/<\/ol>\s*<ol>/g, '');

        // Bold
        html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        
        // Italic
        html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');

        // Parse external links
        html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>');

        // Split paragraphs by double newline and wrap in p tags
        const blocks = html.split(/\n\n+/);
        html = blocks.map(block => {
            block = block.trim();
            if (!block) return '';
            
            // Skip wrapping pre-elements or lists in p tags
            if (block.startsWith('<pre>') || block.startsWith('<ul>') || block.startsWith('<ol>') || block.startsWith('<h')) {
                return block;
            }
            
            return `<p>${block.replace(/\n/g, '<br>')}</p>`;
        }).join('');

        return html;
    }

    // Dynamic copy button execution
    document.addEventListener('click', (e) => {
        const copyBtn = e.target.closest('.copy-code-btn');
        if (copyBtn) {
            const targetId = copyBtn.getAttribute('data-target');
            const codeEl = document.getElementById(targetId);
            if (codeEl) {
                const textToCopy = codeEl.textContent;
                navigator.clipboard.writeText(textToCopy).then(() => {
                    const originalHTML = copyBtn.innerHTML;
                    copyBtn.innerHTML = `
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12" style="margin-right:4px;"><polyline points="20 6 9 17 4 12"></polyline></svg>
                        Copied!
                    `;
                    setTimeout(() => {
                        copyBtn.innerHTML = originalHTML;
                    }, 2000);
                });
            }
        }
    });
});
