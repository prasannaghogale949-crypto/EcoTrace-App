// app.js

// Initialize icons
if (window.lucide) {
    lucide.createIcons();
}

// -- Storage Management --
const STORAGE_KEY = 'ecotrace-logs';

function getLogs() {
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    } catch(e) { return []; }
}

function saveLog(log) {
    try {
        const logs = getLogs();
        logs.unshift(log); // Add to beginning
        localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
        return logs;
    } catch(e) { return []; }
}

function getCategoryIcon(category) {
    const icons = { transport: 'car', energy: 'zap', diet: 'salad', shopping: 'shopping-bag' };
    return icons[category] || 'leaf';
}

function formatDate(dateString) {
    const d = new Date(dateString);
    return d.toLocaleDateString();
}

function getRecommendationForCategory(category) {
    const recos = {
        transport: { title: "Shift some car trips to transit", desc: "Transport makes up a large portion of your footprint. Moving even a third of your trips to train or bus could save roughly 4.0 kg CO2e per day." },
        energy: { title: "Optimize home heating/cooling", desc: "Home energy is driving your emissions. Lowering your thermostat by 2 degrees in winter or raising it in summer can save ~2.5 kg CO2e per day." },
        diet: { title: "Try plant-based meals", desc: "Your diet emissions are high. Swapping two red-meat meals a week for plant-based alternatives can significantly reduce your footprint." },
        shopping: { title: "Buy secondhand or repair", desc: "Shopping is your biggest source. Consider repairing electronics or buying secondhand clothes to drastically cut lifecycle emissions." }
    };
    return recos[category] || null;
}

const EMISSION_FACTORS = {
    transport: { 'car-gas': 0.4, 'car-ev': 0.1, 'bus': 0.1, 'train': 0.05, 'flight-short': 150, 'flight-long': 500 },
    energy: { 'electricity': 0.4, 'gas': 5.3 },
    diet: { 'beef': 4.0, 'poultry': 1.5, 'vegetarian': 0.8, 'vegan': 0.4 },
    shopping: { 'clothes': 0.1, 'electronics': 0.2, 'furniture': 0.15 }
};

// -- SPA Navigation --
const navBtns = document.querySelectorAll('.nav-btn');
const sections = document.querySelectorAll('.spa-section');

navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        // Remove active class from all
        navBtns.forEach(b => b.classList.remove('active'));
        sections.forEach(s => s.classList.remove('active'));
        
        // Add active class to clicked
        btn.classList.add('active');
        const targetId = btn.getAttribute('data-target');
        document.getElementById(targetId).classList.add('active');

        // Scroll to top
        window.scrollTo(0,0);
    });
});

// -- UI Updates --
const dashTotal = document.getElementById('dash-total');
const dashAvg = document.getElementById('dash-avg');
const dashProgressCircle = document.getElementById('dash-progress-circle');
const dashProgressText = document.getElementById('dash-progress-text');
const recentLogsContainer = document.getElementById('recent-logs');
const insightsAvg = document.getElementById('insights-avg');
const insightsDiffGlobal = document.getElementById('insights-diff-global');
const recommendationsList = document.getElementById('recommendations-list');
const logForm = document.getElementById('log-form');

const chatMessages = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const suggestionChips = document.querySelectorAll('.chip');

const TARGET_DAILY = 15;
const GLOBAL_DAILY = 10.96;

function updateUI() {
    const logs = getLogs();
    
    // 1. Calculate Totals and Averages
    const total = logs.reduce((sum, log) => sum + parseFloat(log.co2e), 0);
    
    // Group by unique days for average (naive approach for prototype)
    const uniqueDays = new Set(logs.map(l => new Date(l.date).toDateString())).size;
    const avg = logs.length > 0 ? (total / Math.max(1, uniqueDays)) : 0;

    // Update Text
    if (dashTotal) dashTotal.textContent = total.toFixed(1);
    if (dashAvg) dashAvg.textContent = avg.toFixed(1);
    if (insightsAvg) insightsAvg.textContent = `${avg.toFixed(1)} kg CO2e`;

    // 2. Dashboard Goal Progress
    if (dashProgressCircle) {
        let percent = Math.min((avg / TARGET_DAILY) * 100, 100);
        if (isNaN(percent)) percent = 0;
        dashProgressCircle.style.setProperty('--p', `${percent}%`);
        dashProgressText.textContent = `${Math.round(percent)}%`;
        // Change color if over target
        if (avg > TARGET_DAILY) {
            dashProgressCircle.style.background = `conic-gradient(#ff3b30 var(--p, 0%), var(--surface-2) 0)`;
            dashProgressText.style.color = '#ff3b30';
        } else {
            dashProgressCircle.style.background = `conic-gradient(var(--accent) var(--p, 0%), var(--surface-2) 0)`;
            dashProgressText.style.color = '';
        }
    }

    // 3. Category Progress Bars
    let catTotals = { transport: 0, energy: 0, diet: 0, shopping: 0 };
    logs.forEach(l => { if(catTotals[l.category] !== undefined) catTotals[l.category] += parseFloat(l.co2e); });
    
    for (let cat in catTotals) {
        const fillEl = document.getElementById(`cat-${cat}`);
        const valEl = document.getElementById(`val-${cat}`);
        if (fillEl && valEl) {
            const pct = total > 0 ? (catTotals[cat] / total) * 100 : 0;
            fillEl.style.width = `${pct}%`;
            valEl.textContent = `${Math.round(pct)}%`;
        }
    }

    // 4. Recent Logs
    if (recentLogsContainer) {
        if (logs.length === 0) {
            recentLogsContainer.innerHTML = '<p class="text-sm text-fg-muted">No activities logged yet.</p>';
        } else {
            recentLogsContainer.innerHTML = '';
            logs.slice(0, 5).forEach(log => {
                const div = document.createElement('div');
                div.className = 'flex items-center justify-between border-b pb-3';
                div.style.borderColor = 'var(--border)';
                div.innerHTML = `
                    <div class="flex items-center gap-3">
                        <span class="icon-box icon-box-small" style="background:var(--surface-2); border:none; color:var(--fg);">
                            <i data-lucide="${getCategoryIcon(log.category)}"></i>
                        </span>
                        <div>
                            <p class="font-medium text-sm text-fg">${log.description}</p>
                            <p class="text-xs text-fg-subtle">${formatDate(log.date)} &middot; ${log.category}</p>
                        </div>
                    </div>
                    <div class="font-bold text-accent text-sm">
                        ${parseFloat(log.co2e).toFixed(1)} kg
                    </div>
                `;
                recentLogsContainer.appendChild(div);
            });
            if (window.lucide) lucide.createIcons();
        }
    }

    // 5. Insights View Logic
    if (insightsDiffGlobal) {
        if (avg > GLOBAL_DAILY) {
            const diff = (((avg - GLOBAL_DAILY) / GLOBAL_DAILY) * 100).toFixed(1);
            insightsDiffGlobal.textContent = `↑ ${diff}% above global avg`;
            insightsDiffGlobal.style.color = '#ff3b30'; // Red
        } else if (logs.length > 0) {
            const diff = (((GLOBAL_DAILY - avg) / GLOBAL_DAILY) * 100).toFixed(1);
            insightsDiffGlobal.textContent = `↓ ${diff}% below global avg`;
            insightsDiffGlobal.style.color = 'var(--accent)'; // Cyan
        } else {
            insightsDiffGlobal.textContent = `Log activities to compare`;
            insightsDiffGlobal.style.color = 'var(--fg-subtle)';
        }
    }

    if (recommendationsList) {
        recommendationsList.innerHTML = '';
        if (logs.length === 0) {
            recommendationsList.innerHTML = '<p class="text-fg-muted">Log your first activity to see personalized recommendations here.</p>';
        } else {
            // Find highest category
            let maxCat = Object.keys(catTotals).reduce((a, b) => catTotals[a] > catTotals[b] ? a : b);
            
            const reco = getRecommendationForCategory(maxCat);

            if (reco) {
                const div = document.createElement('div');
                div.className = 'card flex-col gap-2';
                div.innerHTML = `
                    <div class="flex items-center gap-3 mb-2">
                        <span class="icon-box icon-box-small">
                            <i data-lucide="${getCategoryIcon(maxCat)}"></i>
                        </span>
                        <h4 class="font-bold">${reco.title}</h4>
                    </div>
                    <p class="text-sm text-fg-muted">${reco.desc}</p>
                    <p class="text-xs font-bold text-accent mt-2">Opportunity: High Impact</p>
                `;
                recommendationsList.appendChild(div);
                if (window.lucide) lucide.createIcons();
            }
        }
    }
}

// -- Dynamic Form Handling & CO2e Calculation --
const categorySelect = document.getElementById('category');
const dynamicGroups = document.querySelectorAll('.dynamic-group');
const liveCalcDisplay = document.getElementById('live-calc-co2e');

// All input elements that trigger recalculation
const calcInputs = [
    document.getElementById('transport-mode'), document.getElementById('transport-distance'),
    document.getElementById('energy-type'), document.getElementById('energy-amount'),
    document.getElementById('diet-type'), document.getElementById('diet-amount'),
    document.getElementById('shopping-type'), document.getElementById('shopping-amount')
];

function calculateCO2e() {
    const cat = categorySelect.value;
    let co2e = 0;
    
    if (cat === 'transport') {
        const mode = document.getElementById('transport-mode').value;
        if (mode.startsWith('flight')) {
            document.getElementById('transport-distance-container').style.display = 'none';
            co2e = EMISSION_FACTORS.transport[mode];
        } else {
            document.getElementById('transport-distance-container').style.display = 'block';
            const dist = parseFloat(document.getElementById('transport-distance').value) || 0;
            co2e = EMISSION_FACTORS.transport[mode] * dist;
        }
    } else if (cat === 'energy') {
        const type = document.getElementById('energy-type').value;
        const amount = parseFloat(document.getElementById('energy-amount').value) || 0;
        co2e = EMISSION_FACTORS.energy[type] * amount;
    } else if (cat === 'diet') {
        const type = document.getElementById('diet-type').value;
        const amount = parseFloat(document.getElementById('diet-amount').value) || 0;
        co2e = EMISSION_FACTORS.diet[type] * amount;
    } else if (cat === 'shopping') {
        const type = document.getElementById('shopping-type').value;
        const amount = parseFloat(document.getElementById('shopping-amount').value) || 0;
        co2e = EMISSION_FACTORS.shopping[type] * amount;
    }
    
    liveCalcDisplay.textContent = co2e.toFixed(1);
    return co2e.toFixed(1);
}

// Show/hide fields based on category
if (categorySelect) {
    categorySelect.addEventListener('change', () => {
        dynamicGroups.forEach(group => group.style.display = 'none');
        document.getElementById(`fields-${categorySelect.value}`).style.display = 'block';
        calculateCO2e();
    });
}

// Recalculate on any input change
calcInputs.forEach(input => {
    if (input) {
        input.addEventListener('input', calculateCO2e);
        input.addEventListener('change', calculateCO2e);
    }
});

// Form submission
if (logForm) {
    logForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const category = categorySelect.value;
        const co2e = calculateCO2e();
        
        // Generate a description based on the input
        let description = "";
        if (category === 'transport') {
            const modeText = document.getElementById('transport-mode').options[document.getElementById('transport-mode').selectedIndex].text;
            if (document.getElementById('transport-mode').value.startsWith('flight')) {
                description = `Took a ${modeText}`;
            } else {
                const dist = document.getElementById('transport-distance').value || 0;
                description = `Travelled ${dist} miles by ${modeText}`;
            }
        } else if (category === 'energy') {
            const typeText = document.getElementById('energy-type').options[document.getElementById('energy-type').selectedIndex].text;
            const amount = document.getElementById('energy-amount').value || 0;
            description = `Used ${amount} of ${typeText}`;
        } else if (category === 'diet') {
            const typeText = document.getElementById('diet-type').options[document.getElementById('diet-type').selectedIndex].text;
            const amount = document.getElementById('diet-amount').value || 0;
            description = `Ate ${amount}x ${typeText}`;
        } else if (category === 'shopping') {
            const typeText = document.getElementById('shopping-type').options[document.getElementById('shopping-type').selectedIndex].text;
            const amount = document.getElementById('shopping-amount').value || 0;
            description = `Spent $${amount} on ${typeText}`;
        }
        
        saveLog({
            id: Date.now().toString(),
            date: new Date().toISOString(),
            category,
            description,
            co2e
        });
        
        logForm.reset();
        calculateCO2e(); // Reset display to 0
        updateUI();
        
        // Auto switch to dashboard to see the update
        navBtns[0].click();
    });
}

// -- AI Assistant Mock --
function addChatMessage(text, sender) {
    const div = document.createElement('div');
    div.className = `chat-bubble ${sender}`;
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

if (chatForm) {
    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const msg = chatInput.value.trim();
        if (!msg) return;
        
        addChatMessage(msg, 'user');
        chatInput.value = '';
        
        // Hide suggestion chips once chatting starts
        const chipsContainer = document.getElementById('suggestion-chips');
        if (chipsContainer) chipsContainer.style.display = 'none';
        
        // Mock AI response
        setTimeout(() => {
            const lowerMsg = msg.toLowerCase();
            let reply = "I'm not sure about the exact figure, but based on your logs, small consistent changes will help you reach your 15kg/day target.";
            
            if (lowerMsg.includes('drive') || lowerMsg.includes('car') || lowerMsg.includes('mile') || lowerMsg.includes('transport')) {
                reply = "An average gasoline car emits about 0.4 kg of CO2 per mile driven. Switching to public transit can reduce this by over 60%.";
            } else if (lowerMsg.includes('diet') || lowerMsg.includes('meat') || lowerMsg.includes('food')) {
                reply = "A single beef burger produces about 4 kg of CO2e. Swapping to a plant-based alternative can reduce this by up to 90%!";
            } else if (lowerMsg.includes('track') || lowerMsg.includes('stand')) {
                const logs = getLogs();
                if (logs.length > 0) {
                    const avg = logs.reduce((s, l) => s + parseFloat(l.co2e), 0) / Math.max(1, new Set(logs.map(l=>new Date(l.date).toDateString())).size);
                    if (avg > TARGET_DAILY) {
                        reply = `Your daily average is ${avg.toFixed(1)} kg. You're a bit above the ${TARGET_DAILY} kg target. Try checking the Insights tab for ways to cut down!`;
                    } else {
                        reply = `You're doing great! Your average of ${avg.toFixed(1)} kg is below the ${TARGET_DAILY} kg target. Keep it up!`;
                    }
                } else {
                    reply = "You haven't logged anything yet. Log some activities first so I can analyze your progress!";
                }
            } else if (lowerMsg.includes('three') || lowerMsg.includes('ways')) {
                reply = "1. Walk or bike for trips under 2 miles.\n2. Eat one fully plant-based meal a day.\n3. Wash your clothes in cold water.";
            }
            
            addChatMessage(reply, 'ai');
        }, 800);
    });
}

// Suggestion chip clicks
suggestionChips.forEach(chip => {
    chip.addEventListener('click', () => {
        chatInput.value = chip.textContent;
        chatForm.dispatchEvent(new Event('submit'));
    });
});

// Init
updateUI();
